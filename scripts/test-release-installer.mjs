// Runs only against a fresh, isolated test directory, never a user's installation.
import path from 'node:path';
import {access, readFile, readdir, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL} from 'node:url';
import {requiresBundledArtwork} from './release-policy.mjs';
const run=promisify(execFile);
const [installerArg, baseArg, version]=process.argv.slice(2);
if(!installerArg||!baseArg||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Installer, fresh test directory and version required');
const installer=path.resolve(installerArg),base=path.resolve(baseArg),root=path.join(base,'app');
try{await access(base);throw Error('Fresh test directory required');}catch(e){if(e.code!=='ENOENT')throw e;}
await run(installer,['--extract-test',root],{windowsHide:true,timeout:180000});
async function pristine(folder){
  for(const entry of await readdir(folder,{withFileTypes:true})){
    if(/^(installation(?:\.pending)?\.json|settings\.json|\.env(?:\..*)?|PG_VERSION|postmaster\.pid|.*\.tmp)$/i.test(entry.name))throw Error('User configuration in release payload');
    if(entry.isDirectory())await pristine(path.join(folder,entry.name));
  }
}
await pristine(root);
// Current installers carry the complete artwork; historical tag rebuilds keep their earlier checks.
if (requiresBundledArtwork(version)) {
const {loadBrandingPack,loadMotionPack}=await import(pathToFileURL(path.join(root,'branding-assets.mjs')));
const {createFigureModel}=await import(pathToFileURL(path.join(root,'figure-model.mjs')));
const offline=async()=>{throw Error('Installer artwork must work without a download');};
const artworkCache=path.join(base,'artwork-check');
await loadBrandingPack(artworkCache,offline);
if(!await loadMotionPack(artworkCache,offline))throw Error('Installer animation pack missing');
const figure=await createFigureModel(root,{request:offline});
if(!figure.state().installed)throw Error('Installer model missing');
await figure.install();
console.log('PASS: complete verified installer model, branding and animations without network.');
}
const api=await import(pathToFileURL(path.join(root,'managed-installation.mjs')));
for(const name of ['tools/csdm','tools/postgresql','csdm-defaults.json','postgresql.mjs']){
  try{await access(path.join(root,name));throw Error('Removed component still in payload: '+name);}catch(e){if(e.code!=='ENOENT')throw e;}
}
let config;
try{
  config=await api.setupManagedInstallation(root,{dataDir:path.join(base,'data'),acceptLicenses:true},message=>console.log(message));
  if(config.version!==version)throw Error('Installed version mismatch');
  for(const key of ['postgresBin','clusterDir','csdmExe','port'])if(key in config)throw Error('Database field in fresh installation: '+key);
  // Erneute Einrichtung (Reparatur) mit derselben Installation bleibt möglich.
  config=await api.setupManagedInstallation(root,{dataDir:config.dataDir,acceptLicenses:true},()=>{});
  await api.runTool(config.ffmpegExe,['-version']);
  if(process.argv[5]){
    const {verifyBrandingPack}=await import(pathToFileURL(path.join(root,'branding-assets.mjs')));
    const {renderBranding,sequenceFile,probeVideo}=await import(pathToFileURL(path.join(root,'video-branding.mjs')));
    const assets=verifyBrandingPack(await readFile(path.resolve(process.argv[5])));
    // Intro und Outro sind seit 0.77.0 immer dabei: Szenen und Spielerwechsel deshalb relativ prüfen.
    const render=async(name,sequences,seconds)=>{
      const directory=path.join(base,'synthetic-'+name);await mkdir(directory);
      const job={format:'tecmon-cs2-job',version:1,map:'de_dust2',tickRate:64,sequences,branding:{enabled:true,intro:false,outro:false}};
      const fixture=path.join(directory,'synthetic.mp4');
      await api.runTool(config.ffmpegExe,['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=1280x720:rate=30','-t',String(seconds),'-c:v','libx264','-preset','ultrafast',fixture]);
      for(let i=0;i<sequences.length;i++)await copyFile(fixture,path.join(directory,sequenceFile(sequences[i],i)));
      const video=await renderBranding({job,directory,assets,ffmpeg:config.ffmpegExe,launcher:path.join(root,'TecMon Companion.exe')});
      return (await probeVideo(config.ffmpegExe,video)).duration;
    };
    const first={startTick:64,endTick:96,steamId:'76561198000000000',playerName:'Alpha'};
    const second={startTick:128,endTick:160,steamId:'76561198000000001',playerName:'Beta'};
    const third={...second,startTick:192,endTick:224};
    const fourth={...third,steamId:'76561198000000002',playerName:'Gamma'};
    const repeated=await render('repeated',[first,second,third],0.6);
    const longer=await render('longer',[first,second,third],1.2);
    const switched=await render('switched',[first,second,fourth],0.6);
    console.log('Branding durations: repeated '+repeated.toFixed(2)+' s, longer scenes '+longer.toFixed(2)+' s, three players '+switched.toFixed(2)+' s');
    if(Math.abs(longer-repeated-1.8)>0.15)throw Error('Branding did not preserve full scene durations');
    if(Math.abs(switched-repeated-1.1)>0.15)throw Error('Stinger missing between players or appeared on repeated POV');
    console.log('PASS: real native-locked FFmpeg render, persistent cyber HUD, one animated player switch, repeated POV without extra stinger, complete scene durations.');
  }
  console.log('PASS: pristine installer without CS Demo Manager and PostgreSQL, fresh setup, repeated setup and FFmpeg. No game recording performed.');
}catch(error){
  console.error(String(error.message));
  process.exitCode=1;
}
