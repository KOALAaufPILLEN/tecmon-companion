import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';

test('screen chat refresh retains look values and renders OCR languages on unchanged profiles',async()=>{
  const {document}=parseHTML(readFileSync(new URL('../public/index.html',import.meta.url),'utf8'));
  const state={screen:{enabled:false,available:true,notice:[],profiles:[],ocrLangs:['en-US'],interval:1000},
    chat:{look:{width:43,height:19,font:18,cover:true},languages:{de:'Deutsch'},language:'de'},messages:[]};
  const context=vm.createContext({document,Intl,CHAT_ENGINE:{},$:id=>document.getElementById(id),api:async()=>state,
    fillSelect:()=>{},renderGemma:()=>{},el:(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;}});
  const source=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  vm.runInContext(source.slice(source.indexOf('let screenState='),source.indexOf('let gemmaDevicesAsked=')),context);
  await vm.runInContext('loadScreenChat()',context);
  await vm.runInContext('loadScreenChat()',context);
  assert.equal(document.getElementById('screen-overlay-width').value,'43');
  assert.equal(document.getElementById('screen-overlay-height').value,'19');
  assert.equal(document.getElementById('screen-overlay-cover').checked,true);
  assert.match(document.getElementById('screen-chat-ocr-hint').textContent,/Englisch/);
});
