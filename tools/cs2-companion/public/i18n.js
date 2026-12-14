/* Sprachauswahl der Oberfläche (Nutzerwunsch 13.12.2026, docs/localization.md).
   Deutsch bleibt die Quellsprache: Jede Übersetzung steht in public/i18n/<sprache>.json unter ihrem deutschen Text.
   Der Server legt den Katalog der gewählten Sprache (desktop.json „language“) als window.TECMON_I18N in die Seite.
   Übersetzt werden nur fertige Texte der Oberfläche: Textknoten, title/placeholder/aria-label/alt und kurze Absätze mit
   einfachen Auszeichnungen (b, kbd, code …) als Ganzes. Was im Katalog fehlt, bleibt deutsch. Bereiche mit translate="no"
   (Chatzeilen, Namen, Dateinamen) werden nie angefasst. Code, der Texte der Seite zurückliest, nutzt TecMonI18n.text(). */
(function(root){
  'use strict';
  /* Feste Liste, nur anhängen. Gleich LANGUAGES in desktop-settings.mjs (UI_LANGUAGES). */
  const LANGUAGES=[['de','Deutsch'],['en','English'],['es','Español'],['fr','Français'],['pt','Português'],['pl','Polski'],['tr','Türkçe'],['ru','Русский']];
  const INLINE=new Set(['B','I','STRONG','EM','KBD','CODE','BR','U','SUB','SUP','Q','MARK','S']);
  const ATTRS=['title','placeholder','aria-label','alt'];
  const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','svg','SVG','CODE','KBD','PRE']);
  const norm=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
  const wanted=s=>/[A-Za-zÄÖÜäöüß]{2}/.test(s);
  const NUM=/\d+(?:[.,:]\d+)*/g;
  /* Schlüssel für Absätze mit einfachen Auszeichnungen: das innere HTML ohne Attribute, Leerraum zusammengefasst.
     Nur wenn alle Unterelemente reine Auszeichnung ohne Attribute sind (keine Knöpfe, Felder, Kennungen). */
  function unitKey(el){
    if(!el||!el.children||!el.children.length)return null;
    let text=false;
    for(const node of el.querySelectorAll('*')){if(!INLINE.has(node.tagName)||node.attributes.length)return null;}
    for(const node of el.childNodes)if(node.nodeType===3&&wanted(node.data))text=true;
    if(!text)return null;
    return norm(el.innerHTML.replace(/<br\s*\/?>/gi,'<br>'));
  }
  const tags=html=>(String(html).match(/<\/?[a-z]+\b[^>]*>/gi)||[]).map(t=>t.toLowerCase().replace(/\s+/g,'')).sort().join('|');
  function create(catalog,lang){
    const table=catalog&&typeof catalog==='object'?catalog:{};
    /* Zahlen im Text (Level 4, 0,5 s, 0.71.5) als {0}, {1} … nachschlagen und danach wieder einsetzen. */
    function lookup(source){
      const key=norm(source);if(!key)return null;
      if(Object.prototype.hasOwnProperty.call(table,key))return table[key];
      const numbers=[];const template=key.replace(NUM,m=>'{'+(numbers.push(m)-1)+'}');
      if(numbers.length&&Object.prototype.hasOwnProperty.call(table,template)){const out=table[template];return out.replace(/\{(\d+)\}/g,(m,i)=>numbers[+i]!=null?numbers[+i]:m);}
      /* Zusammengesetzte Statuszeilen („Ansicht Einfach · Figur 3D“) Stück für Stück. */
      if(key.includes(' · ')){const parts=key.split(' · ');let hit=false;const out=parts.map(p=>{const t=lookup(p);if(t!=null){hit=true;return t;}return p;});if(hit)return out.join(' · ');}
      return null;
    }
    const t=s=>{if(lang==='de')return s;const out=lookup(s);return out==null?s:out;};
    const format=(s,...values)=>t(s).replace(/\{(\d+)\}/g,(m,i)=>values[+i]!=null?String(values[+i]):m);
    const originals=new WeakMap(),units=new WeakMap();
    let applying=false;
    function translateText(node){
      const data=node.data;if(!wanted(data))return;
      const before=originals.get(node);
      /* Schon übersetzt und unverändert: nichts tun. Sonst gilt der aktuelle Text als neuer deutscher Text. */
      if(before!==undefined&&before.out===data)return;
      const out=lookup(data);if(out==null){originals.delete(node);return;}
      const lead=data.match(/^\s*/)[0],trail=data.match(/\s*$/)[0],next=lead+out+trail;
      originals.set(node,{src:data,out:next});if(next!==data)node.data=next;
    }
    function translateAttrs(el){
      for(const name of ATTRS){
        const value=el.getAttribute&&el.getAttribute(name);if(!value||!wanted(value))continue;
        const mark='data-i18n-'+name,seen=el.getAttribute(mark);
        if(seen!=null&&value===el.__i18nOut&&el.__i18nOut)continue;
        const out=lookup(value);if(out==null||out===value)continue;
        el.__i18nOut=out;el.setAttribute(mark,value);el.setAttribute(name,out);
      }
    }
    function translateUnit(el){
      const key=unitKey(el);if(!key)return false;
      const done=units.get(el);if(done&&done.out===norm(el.innerHTML))return true;
      const out=lookup(key);if(out==null)return false;
      /* Nur übernehmen, wenn die Übersetzung genau dieselben Auszeichnungen enthält (keine neuen Elemente). */
      if(tags(out)!==tags(key)||/<(?!\/?(b|i|strong|em|kbd|code|br|u|sub|sup|q|mark|s)>)/i.test(out))return false;
      units.set(el,{src:key,out:norm(out)});el.innerHTML=out;return true;
    }
    function walk(node){
      if(!node)return;
      if(node.nodeType===3){const parent=node.parentNode;if(parent&&!skipped(parent))translateText(node);return;}
      if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
      if(node.nodeType===1){if(skipped(node))return;translateAttrs(node);if(translateUnit(node))return;}
      for(const child of Array.from(node.childNodes))walk(child);
    }
    function skipped(el){
      for(let n=el;n&&n.nodeType===1;n=n.parentNode){
        if(SKIP.has(n.tagName))return true;
        if(n.getAttribute('translate')==='no')return true;
      }
      return false;
    }
    function apply(rootNode){if(lang==='de'||applying)return;applying=true;try{walk(rootNode);}finally{applying=false;}}
    /* Deutscher Text eines Elements, auch nach dem Übersetzen (für Code, der Zustände aus Texten liest). */
    function text(el){
      if(!el)return '';
      if(el.nodeType===3){const o=originals.get(el);return o&&o.out===el.data?o.src:el.data;}
      const unit=units.get(el);if(unit&&unit.out===norm(el.innerHTML))return unit.src.replace(/<[^>]+>/g,'');
      let out='';for(const child of el.childNodes)out+=child.nodeType===1||child.nodeType===3?text(child):'';
      return out;
    }
    return {lang,languages:LANGUAGES,t,format,apply,text,lookup,unitKey,catalog:table};
  }
  const api={LANGUAGES,create,unitKey,norm};
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(!root||!root.document)return;
  const document=root.document;
  const html=document.documentElement;
  const lang=LANGUAGES.some(l=>l[0]===html.lang)?html.lang:'de';
  const i18n=create(lang==='de'?{}:root.TECMON_I18N,lang);
  root.TecMonI18n=Object.assign(i18n,{create,unitKey});
  if(lang==='de')return;
  /* Rückfragen von app.js (confirm/alert) laufen am DOM vorbei: Zeilen einzeln übersetzen. */
  const dialogText=m=>String(m).split('\n').map(line=>i18n.t(line)).join('\n');
  for(const name of ['confirm','alert']){const original=root[name];if(typeof original==='function')root[name]=m=>original.call(root,dialogText(m));}
  const start=()=>{
    if(document.title)document.title=i18n.t(document.title);
    i18n.apply(document.body);html.classList.add('i18n-ready');
    const observer=new MutationObserver(records=>{
      const touched=new Set();
      for(const r of records){
        if(r.type==='characterData')touched.add(r.target);
        else if(r.type==='attributes')touched.add(r.target);
        else for(const n of r.addedNodes)touched.add(n);
      }
      for(const n of touched){if(n.isConnected===false)continue;if(n.nodeType===1&&n.parentNode&&n.parentNode.nodeType===1){/* Absatz mit Auszeichnung neu übersetzen, wenn sich ein Teil darin änderte. */const p=n.parentNode;if(unitKey(p)){i18n.apply(p);continue;}}if(n.nodeType===3&&n.parentNode&&unitKey(n.parentNode)){i18n.apply(n.parentNode);continue;}i18n.apply(n);}
      observer.takeRecords();
    });
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof window!=='undefined'?window:null);
