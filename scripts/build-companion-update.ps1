param(
  [Parameter(Mandatory=$true)][string]$ApplicationDirectory,
  [Parameter(Mandatory=$true)][string]$BuildDirectory,
  [Parameter(Mandatory=$true)][string]$OutputDirectory,
  [string]$Version=''
)
$ErrorActionPreference='Stop'
if(!$Version){$Version=(Get-Content -LiteralPath (Join-Path (Split-Path -Parent $PSScriptRoot) 'package.json') -Raw|ConvertFrom-Json).version}
if($Version -notmatch '^\d+\.\d+\.\d+$'){throw 'Invalid version'}
$repo=Split-Path -Parent $PSScriptRoot
$source=Join-Path $repo 'tools/cs2-companion'
$stage=Join-Path $BuildDirectory 'update-app'
if(Test-Path -LiteralPath $stage){throw 'Fresh update build directory required'}
New-Item -ItemType Directory -Path $stage,$OutputDirectory -Force | Out-Null
Copy-Item -Path (Join-Path $source '*.mjs') -Destination $stage
Copy-Item -LiteralPath (Join-Path $source 'public') -Destination $stage -Recurse
# Diese Bilder stecken nur als Ressourcen in der EXE; als Dateien würden sie die Update-EXE doppelt belasten.
foreach($name in @('desktop-bot.png','desktop-bot-3d.png','splash-logo.png')) {Remove-Item -LiteralPath (Join-Path $stage ('public/'+$name))}
foreach($name in @('README.md','unpack-tools.ps1','figure-model.json','figure-model-catalog.json')) {Copy-Item -LiteralPath (Join-Path $source $name) -Destination $stage}
# Eigener Demo-Rewriter (Agenten-Tausch); die Release-Pipeline baut ihn vorher mit cargo.
$rewriter=Join-Path $source 'tecmon-demo-rewriter.exe'
if(Test-Path -LiteralPath $rewriter) { Copy-Item -LiteralPath $rewriter -Destination $stage -Force } else { Write-Warning 'tecmon-demo-rewriter.exe fehlt: Agenten-Tausch ist in diesem Paket nicht verfügbar.' }
foreach($name in @('dependency-manifest.json','THIRD-PARTY-NOTICES.txt')) {Copy-Item -LiteralPath (Join-Path $source ('windows/'+$name)) -Destination $stage}
& (Join-Path $PSScriptRoot 'prepare-companion-desktop.ps1') -Stage $stage -Cache (Join-Path $BuildDirectory 'desktop-cache')
$compiler=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$native=Join-Path $source 'windows/TecMon.cs'
$refs=@('/nologo','/target:winexe','/platform:x64','/optimize+','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/r:System.Web.Extensions.dll','/r:Microsoft.CSharp.dll',('/win32icon:'+(Join-Path $source 'windows/tecmon.ico')))
$refs+=('/resource:'+(Join-Path $source 'public/splash-logo.png')+',TecMonLogo')
$refs+=('/resource:'+(Join-Path $source 'public/desktop-bot.png')+',TecMonBot')
$refs+=('/resource:'+(Join-Path $source 'public/desktop-bot-3d.png')+',TecMonBot3D')
# Das 3D-Modell (High process) steckt seit 0.62.0 nicht mehr in der EXE: Das Update übernimmt es aus der bisherigen EXE
# (FigureModelSource.Migrate), sonst lädt der Dienst es bei Bedarf aus dem festen Repository-Commit (figure-model.json).
& $compiler @refs ('/out:'+(Join-Path $stage 'TecMon Companion.exe')) $native
if($LASTEXITCODE -ne 0){throw 'Launcher build failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $BuildDirectory 'update.zip'
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip,[IO.Compression.CompressionLevel]::Optimal,$false)
$filename='TecMon-Companion-Update-'+$Version+'.exe'
$updater=Join-Path $OutputDirectory $filename
# Der äußere Updater zeigt nur Fortschritt: ohne Figur-Ressourcen (Bot, 3D-Bogen), damit die Update-EXE
# unter der 20-MB-Grenze älterer Companions (updater.mjs bis 0.46.1) bleibt. Die Figur steckt in der App im Paket.
$updaterRefs=@($refs|Where-Object {$_ -notmatch ',TecMon(Bot|Bot3D)$'})
& $compiler @updaterRefs ('/out:'+$updater) ('/resource:'+$zip+',TecMonUpdate') $native
if($LASTEXITCODE -ne 0){throw 'Updater build failed'}
$updaterSize=(Get-Item -LiteralPath $updater).Length
if($updaterSize -gt 20MB){throw "Update-EXE ist $updaterSize Bytes groß; ältere Companions laden höchstens 20 MB."}
@{version=$Version;filename=$filename;sha256=(Get-FileHash -LiteralPath $updater).Hash.ToLowerInvariant();size=(Get-Item -LiteralPath $updater).Length} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $OutputDirectory 'TecMon-Companion-Update.json') -Encoding utf8
Write-Output $updater
