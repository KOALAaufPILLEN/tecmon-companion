/* Gemeinsame Statusleiste bleibt außerhalb der umsortierten/eingeklappten Menükarten. */
(function(root){
  function activities(s){
    const rows=[];
    const update=s.updates?.progress;
    if(update?.message)rows.push({kind:'update',title:'Companion-Update',text:update.message,progress:update.phase==='download'&&update.total>0?Math.min(100,Math.floor(update.received/update.total*100)):null,waiting:update.phase==='waiting',error:update.phase==='error'});
    const labels={checking:'Matchbestand prüfen',downloading:'Demo herunterladen',analyzing:'Stats auswerten',saving:'Auswertung lokal speichern / Upload vormerken',done:'Auswertung abgeschlossen',error:'Auswertung fehlgeschlagen'};
    for(const a of s.statsActivity||[])rows.push({kind:'stats',title:'CS2 · Stats',text:a.paused?'Keine aktuelle Rückmeldung vom Browser. TecMon-Seite offen lassen oder dort fortsetzen.':`${labels[a.phase]||'Auswertung'}${a.total ? ` · ${a.completed}/${a.total} Matches` : ''}`,progress:a.paused?null:a.percent,error:a.phase==='error',action:a.paused||a.phase==='error'?'stats':undefined});
    for(const j of s.jobs||[])if(['preparing','downloading','analyzing','recording','branding','camera','error'].includes(j.status)){
      const text={preparing:'Aufnahme vorbereiten',downloading:'Demo herunterladen',analyzing:'Demo und Szenen prüfen',recording:'Szenen in CS2 aufnehmen',branding:'Video schneiden und Branding rendern',camera:'Kamerapunkte in CS2 setzen',error:'Videoauftrag fehlgeschlagen. Protokoll unter Videos öffnen.'}[j.status];
      rows.push({kind:'video',title:'Video',text,progress:null,error:j.status==='error',action:'videos'});
    }
    if(s.clips?.branding)rows.push({kind:'video',title:'Clip-Video',text:'Clip schneiden und TecMon-Branding rendern …',progress:null,action:'videos'});
    for(const d of s.downloads||[])if(['queued','downloading','error'].includes(d.status))rows.push({kind:'download',title:'Demo-Download',text:d.status==='error'?'Download fehlgeschlagen. Protokoll unter Videos öffnen.':d.status==='queued'?'Download wartet auf seinen Start.':'Demo wird auf diesem PC heruntergeladen …',progress:null,waiting:d.status==='queued',error:d.status==='error',action:'videos'});
    if(s.backlog?.refreshing)rows.push({kind:'stats',title:'CS2 · Stats',text:'Steam nach neuen Matches fragen …',progress:null});
    else if(s.backlog?.error)rows.push({kind:'stats',title:'CS2 · Stats',text:s.backlog.error,progress:null,error:true,action:'stats'});
    else if(s.backlog?.open&&!rows.some(r=>r.kind==='stats'))rows.push({kind:'stats',title:'CS2 · Stats',text:`${s.backlog.open} offene Matches · Auswertung wartet auf den Browser.`,progress:null,action:'stats',waiting:true});
    if(s.auto?.run&&['waiting','downloading','ready','error'].includes(s.auto.run.status))rows.push({kind:'video',title:'Auto-Highlights',text:{waiting:'Warte, bis CS2 geschlossen ist.',downloading:'Highlight-Demo herunterladen …',ready:'Demo bereit · wartet auf die TecMon-Seite.',error:s.auto.run.error||'Highlight-Video fehlgeschlagen.'}[s.auto.run.status],progress:null,error:s.auto.run.status==='error',waiting:s.auto.run.status!=='downloading',action:'videos'});
    if(s.videoTools?.busy||s.updates?.toolsBusy)rows.push({kind:'tools',title:'Werkzeuge',text:'Hersteller-Komponenten prüfen / installieren …',progress:null});
    if(!rows.length)rows.push({kind:'idle',title:'TecMon',text:'Bereit · aktuell keine Verarbeitung.',progress:null,waiting:true});
    return rows;
  }
  root.TecMonActivity={activities};
})(typeof window==='undefined'?globalThis:window);
