/* TurniDSP — Board Monday-style (drag&drop, context menu, slide panel)
   Estratto dal monolite app.html: stesso scope globale, stesso comportamento.
   Ordine di caricamento definito in app.html (vedi fondo pagina). */
// ── Board renderGrid (Monday-style) ──────────────────────────────
var CLS_COLORS_SPA = {
  next:  {bg:'var(--next-bg)', fg:'var(--next)', br:'var(--next-br)', av:'#92400E'},
  samea: {bg:'var(--samea-bg)',fg:'var(--samea)',br:'var(--samea-br)',av:'#1E40AF'},
  sameb: {bg:'var(--sameb-bg)',fg:'var(--sameb)',br:'var(--sameb-br)',av:'#5B21B6'},
  mm:    {bg:'var(--mm-bg)',   fg:'var(--mm)',   br:'var(--mm-br)',   av:'#065F46'},
  abs:   {bg:'var(--abs-bg)',  fg:'var(--abs)',  br:'var(--abs-br)',  av:'#374151'},
  mal:   {bg:'var(--mal-bg)',  fg:'var(--mal)',  br:'var(--mal-br)',  av:'#991B1B'},
  off:   {bg:'var(--off-bg)',  fg:'var(--off)',  br:'var(--off-br)',  av:'#374151'},
};
function getCLS(c){ return CLS_COLORS_SPA[c] || CLS_COLORS_SPA.abs; }
var _grpCollapsed = new Set();
function buildGroups(drivers) {
  var groups=CFG().groups, result=[], used={};
  for(var gi=0;gi<groups.length;gi++){
    var g=groups[gi];
    var drv=drivers.filter(function(d){
      var dc=codeMeta(d.defaultCode||defCode(d.service)).cls||'abs';
      return dc===g.cls&&!used[d.id];
    });
    if(drv.length>0){drv.forEach(function(d){used[d.id]=1;});result.push({cls:g.cls,name:g.name,drivers:drv});}
  }
  var lo=drivers.filter(function(d){return !used[d.id];});
  if(lo.length) result.push({cls:'abs',name:'Altri',drivers:lo});
  return result;
}
function toggleGroup(cls){
  if(_grpCollapsed.has(cls))_grpCollapsed.delete(cls); else _grpCollapsed.add(cls);
  renderGrid();
}

renderGrid = function() {
  var allDays=[]; for(var dd=1;dd<=daysInMonth(YM);dd++) allDays.push(dd);
  var weeks=monthWeeks();
  if(weekIdx>=weeks.length)weekIdx=weeks.length-1;
  if(weekIdx<0)weekIdx=0;
  var visDays=planMode==='week'?(weeks[weekIdx]?weeks[weekIdx].days:allDays):allDays;
  // Header label
  var mNames=['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  var ym=YM.split('-').map(Number);
  var label=mNames[ym[1]-1]+' '+ym[0];
  if(planMode==='week'&&weeks.length){var w=weeks[weekIdx];label+='  ·  Week '+w.week+' · '+fmtDM(YM,w.days[0])+'–'+fmtDM(YM,w.days[w.days.length-1]);}
  var ml=document.getElementById('monthLabel'); if(ml) ml.textContent=label;
  var ps=document.getElementById('planScope'); if(ps) ps.textContent='';
  var wn=document.getElementById('weekNav'); if(wn) wn.style.display='none';
  var now=new Date(),nowISO=now.toISOString().slice(0,7),nowDay=now.getDate();
  var all=scopedActive(),drivers=filteredDrivers();
  gridRefDay=(nowISO===YM&&visDays.includes(nowDay))?nowDay:visDays[0];
  gridDrivers=drivers;gridDays=visDays;refreshCodeList();
  // Bottom KPIs
  var kPres=0,kAbs=0,kOff=0,kViols=0;
  all.forEach(function(dr){
    var c=getCode(dr.id,gridRefDay);if(!c)return;
    var cls=codeCls(c);
    if(c.toUpperCase()==='OFF')kOff++;else if(cls==='mal')kAbs++;else kPres++;
    if(driverHasViolation(dr))kViols++;
  });
  var svs=scopeServices(),fcT=0,plT=0;
  svs.forEach(function(s){visDays.forEach(function(d){fcT+=forecastOf(s,d);plT+=cnt(dayCodes(d,all),s.count);});});
  function setEl(id,v){var e=document.getElementById(id);if(e)e.textContent=v;}
  setEl('kpiDrivers',all.length);setEl('kpiPresent',kPres);setEl('kpiAbsent',kAbs);
  setEl('kpiOff',kOff);setEl('kpiFc',fcT||'—');setEl('kpiCov',fcT>0?Math.round(plT/fcT*100)+'%':'—');
  setEl('kpiViol',kViols);setEl('kpiSyncBar',DB_SYNC?'🟢 DB':'🟡 locale');
  // Legacy compat
  setEl('statDrivers',all.length);setEl('statPresent',kPres);setEl('statAbsent',kAbs);setEl('statOff',kOff);
  // Violation banner
  var viols=all.filter(driverHasViolation),vb=document.getElementById('violBanner');
  if(vb){if(viols.length){vb.style.display='block';vb.innerHTML='<b>⚠️ Attenzione riposi:</b> '+viols.length+' DAS con 7+ giorni consecutivi: '+viols.slice(0,5).map(function(d){return esc(d.cognome);}).join(', ')+(viols.length>5?'…':'')+'.';} else vb.style.display='none';}
  // Grid layout
  var colT='205px repeat('+visDays.length+',50px) 38px';
  document.documentElement.style.setProperty('--grid-cols',colT);
  var html='';
  // Column headers
  html+='<div class="board-thead" style="grid-template-columns:'+colT+'">';
  html+='<div class="col-emp-h">DAS / Servizio</div>';
  visDays.forEach(function(d){
    var isT=nowISO===YM&&d===nowDay;
    var isW=[0,6].includes(new Date(YM+'-'+String(d).padStart(2,'0')).getDay());
    html+='<div class="col-day-h'+(isT?' today-h':'')+(isW?' wend-h':'')+'">'+'<span class="dow">'+dowName(YM,d).toUpperCase()+'</span><span class="dnum">'+d+'</span></div>';
  });
  html+='<div class="col-tot-h">SEM</div></div>';
  if(!drivers.length){
    html+='<div class="board-empty"><div class="ei">👥</div><p>Nessun DAS'+(scopeFil()?' per '+esc(scopeFil()):'')+'. Aggiungilo da "Anagrafica DAS".</p></div>';
    document.getElementById('boardInner').innerHTML=html;return;
  }
  var groups=buildGroups(drivers);
  groups.forEach(function(grp){
    var st=getCLS(grp.cls),collapsed=_grpCollapsed.has(grp.cls);
    html+='<div class="group-block'+(collapsed?' collapsed':'')+'\">';
    html+='<div class="group-header-row" style="grid-template-columns:'+colT+'">';
    html+='<div class="gh-cell" onclick="toggleGroup(\''+grp.cls+'\')"><span class="gh-arrow">▼</span><span class="gh-dot" style="background:'+st.fg+'"></span>'+esc(grp.name)+'<span class="gh-count">'+grp.drivers.length+'</span></div>';
    for(var gi=0;gi<visDays.length;gi++) html+='<div style="background:'+st.bg+';opacity:.3;border-right:1px solid var(--line)"></div>';
    html+='<div style="background:'+st.bg+';opacity:.3"></div></div>';
    if(!collapsed){
      grp.drivers.forEach(function(dr){
        var vflag=consecutiveFlag(dr),viol=Object.keys(vflag).length>0;
        var initials=((dr.cognome||'')[0]||'').toUpperCase()+((dr.nome||'')[0]||'').toUpperCase();
        var wTotal=workedDays(dr,visDays);
        html+='<div class="emp-board-row" style="grid-template-columns:'+colT+'">';
        html+='<div class="emp-cell">'+(viol?'<span class="viol-dot" title="7+ giorni consecutivi">⚠</span>':'')+
          '<div class="emp-avatar" style="background:'+st.av+'">'+esc(initials)+'</div>'+
          '<div style="min-width:0"><div class="emp-name-text">'+esc(dr.cognome)+' '+esc(dr.nome)+'</div>'+
          '<div class="emp-sub-text">'+esc(dr.filiale)+' · '+esc(dr.contratto||'—')+'</div></div></div>';
        visDays.forEach(function(d){
          var code=getCode(dr.id,d),cls=codeCls(code),cst=getCLS(cls);
          var isT=nowISO===YM&&d===nowDay,isW=[0,6].includes(new Date(YM+'-'+String(d).padStart(2,'0')).getDay()),isV=!!vflag[d];
          html+='<div id="c_'+dr.id+'_'+d+'" class="shift-cell'+(isT?' today-sc':'')+(isW?' wend-sc':'')+(isV?' viol-sc':'')+'"'+
            ' onclick="openCellEdit('+dr.id+','+d+')"'+
            ' ondblclick="spOpenPanel('+dr.id+','+d+')"'+
            ' oncontextmenu="boardCtxOpen(event,'+dr.id+','+d+')"'+
            ' ondragover="boardDragOver(event,this)"'+
            ' ondragleave="boardDragLeave(this)"'+
            ' ondrop="boardDrop(event,'+dr.id+','+d+')">';
          if(code){
            html+='<div class="shift-card" draggable="true"'+
              ' ondragstart="boardDragStart(event,'+dr.id+','+d+')"'+
              ' ondragend="boardDragEnd()"'+
              ' style="background:'+cst.bg+';color:'+cst.fg+';border-color:'+cst.br+'"'+
              ' title="'+esc(codeLabel(code))+'">'+esc(code)+'</div>';
          }
          html+='</div>';
        });
        html+='<div class="tot-sc">'+wTotal+'</div></div>';
      });
    }
    html+='</div>';
  });
  document.getElementById('boardInner').innerHTML=html;
};

// ── goToToday / shiftWeek ────────────────────────────────────────
function goToToday(){
  var ti=new Date().toISOString().slice(0,7);
  if(ti!==YM){YM=ti;weekIdx=0;loadMonth();return;}
  var weeks=monthWeeks(),td=new Date().getDate();weekIdx=0;
  for(var i=0;i<weeks.length;i++){if(weeks[i].days.includes(td)){weekIdx=i;break;}}renderGrid();
}
function shiftWeek(dir){
  if(planMode==='week'){var weeks=monthWeeks();weekIdx=Math.max(0,Math.min(weeks.length-1,weekIdx+dir));renderGrid();}
  else shiftMonth(dir);
}

// ── Drag & Drop ──────────────────────────────────────────────────
var _bdSrc=null;
function boardDragStart(e,id,d){_bdSrc={id,d,code:getCode(id,d)};e.dataTransfer.effectAllowed='copyMove';e.target.classList.add('dragging');}
function boardDragEnd(){document.querySelectorAll('.shift-card.dragging').forEach(function(el){el.classList.remove('dragging');});_bdSrc=null;}
function boardDragOver(e,cell){if(!_bdSrc)return;e.preventDefault();var copy=e.altKey||e.ctrlKey;cell.classList.toggle('drag-over',!copy);cell.classList.toggle('copy-over',copy);}
function boardDragLeave(cell){cell.classList.remove('drag-over','copy-over');}
function boardDrop(e,tId,tDay){
  e.preventDefault();e.currentTarget.classList.remove('drag-over','copy-over');
  if(!_bdSrc)return;var copy=e.altKey||e.ctrlKey,src=_bdSrc;
  if(src.id===tId&&src.d===tDay)return;
  if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));
  commitCell(tId,tDay,src.code);if(!copy)commitCell(src.id,src.d,'');
  toast((copy?'📋 Copiato':'↕ Spostato')+': '+(src.code||'vuoto'));renderGrid();
}

// ── Context menu ─────────────────────────────────────────────────
var _bdCtx=null,_bdClipboard=null;
function boardCtxOpen(e,id,d){
  e.preventDefault();_bdCtx={id,d};
  var m=document.getElementById('ctxMenu');
  var p=document.getElementById('ctx-paste');if(p)p.style.display=_bdClipboard?'flex':'none';
  m.style.left=Math.min(e.clientX,window.innerWidth-170)+'px';
  m.style.top=Math.min(e.clientY,window.innerHeight-160)+'px';
  m.style.display='block';
}
document.addEventListener('click',function(){document.getElementById('ctxMenu').style.display='none';});
function boardCtxAction(action){
  if(!_bdCtx)return;var id=_bdCtx.id,d=_bdCtx.d,code=getCode(id,d);
  if(action==='edit')spOpenPanel(id,d);
  else if(action==='copy'){_bdClipboard=code;showKbdHint('📋 Copiato: '+(code||'vuoto'));}
  else if(action==='paste'&&_bdClipboard!==null){if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));commitCell(id,d,_bdClipboard);renderGrid();}
  else if(action==='duplicate'&&code){
    var dow_=dow(YM,d),days=daysInMonth(YM);if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));var n=0;
    for(var dd=1;dd<=days;dd++){if(dow(YM,dd)===dow_){commitCell(id,dd,code);n++;}}toast('Duplicato su '+n+' giorni');renderGrid();
  }
  else if(action==='delete'){if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));commitCell(id,d,'');renderGrid();}
}

// ── Slide panel (shift editor) ────────────────────────────────────
var _spCtxSPA=null;
function spOpenPanel(driverId,day){
  _spCtxSPA={driverId,day};
  var dr=state.drivers.find(function(x){return x.id===driverId;});if(!dr)return;
  var curCode=getCode(driverId,day);
  document.getElementById('spTitle').textContent=dr.cognome+' '+dr.nome;
  document.getElementById('spSub').textContent=dowName(YM,day)+' '+fmtDM(YM,day)+' — '+YM;
  var grid=document.getElementById('spServiceGrid');grid.innerHTML='';
  groupedCodes().forEach(function(g){
    g.codes.forEach(function(c){
      var btn=document.createElement('button');btn.className='sp-service-btn'+(c===curCode?' active':'');
      btn.style.background='var(--'+g.cls+'-bg)';btn.style.color='var(--'+g.cls+')';
      btn.textContent=c;btn.title=codeLabel(c);
      btn.onclick=function(){
        document.querySelectorAll('.sp-service-btn').forEach(function(b){b.classList.toggle('active',b.textContent===c);});
        document.getElementById('spCodeInput').value=c;
      };
      grid.appendChild(btn);
    });
  });
  document.getElementById('spCodeInput').value=curCode||'';
  document.getElementById('spNote').value='';
  var ctr=contracts().find(function(c){return c.code===dr.contratto;});
  document.getElementById('spDriverInfo').innerHTML='<b>'+esc(dr.filiale)+'</b> · '+esc(dr.service)+' · '+esc(dr.contratto||'—')+(ctr?' ('+ctr.ore+'h)':'');
  var dSel=document.getElementById('spDriver');
  dSel.innerHTML=scopedActive().map(function(d){return '<option value="'+d.id+'"'+(d.id===driverId?' selected':'')+'>'+esc(d.cognome)+' '+esc(d.nome)+'</option>';}).join('');
  document.getElementById('spDay').value=day;document.getElementById('spDay').max=daysInMonth(YM);
  var conflicts=[];
  if(curCode&&curCode.toUpperCase()!=='OFF'){var cf=consecutiveFlag(dr);if(Object.keys(cf).length>0)conflicts.push('7+ giorni consecutivi senza riposo');}
  if(dr.ctrType==='determinato'&&dr.expiry){var exp=new Date(dr.expiry+'T00:00:00'),tgt=new Date(YM+'-'+String(day).padStart(2,'0')+'T00:00:00');if(tgt>exp)conflicts.push('Contratto scaduto il '+fmtDate(dr.expiry));}
  document.getElementById('spConflicts').innerHTML=conflicts.map(function(c){return '<div class="sp-conflict"><span>⚠️</span><span>'+esc(c)+'</span></div>';}).join('');
  document.getElementById('slidePanel').classList.add('open');
  document.getElementById('spBackdrop').style.display='block';
  setTimeout(function(){document.getElementById('spCodeInput').focus();},230);
}
function closePanel(){
  document.getElementById('slidePanel').classList.remove('open');
  document.getElementById('spBackdrop').style.display='none';
  _spCtxSPA=null;
}
function boardSpSave(){
  var ctx=_spCtxSPA;if(!ctx)return;
  var code=document.getElementById('spCodeInput').value.trim();
  var resolved=code?resolveCode(code):'';
  if(code&&resolved===null){toast('Codice non valido: '+code);return;}
  if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));
  commitCell(ctx.driverId,ctx.day,resolved||'');
  closePanel();renderGrid();setSaveState('saving');setTimeout(function(){setSaveState('saved');},800);
}
function boardSpDuplicate(){
  var ctx=_spCtxSPA;if(!ctx)return;
  var code=resolveCode(document.getElementById('spCodeInput').value.trim());
  if(!code){toast('Seleziona un codice prima di duplicare');return;}
  var dow_=dow(YM,ctx.day),days=daysInMonth(YM);
  if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));
  var n=0;for(var d=1;d<=days;d++){if(dow(YM,d)===dow_){commitCell(ctx.driverId,d,code);n++;}}
  dirty();renderGrid();closePanel();toast('Duplicato su '+n+' giorni');
}
function boardSpDelete(){
  var ctx=_spCtxSPA;if(!ctx)return;
  if(typeof pushUndo==='function')pushUndo(JSON.parse(JSON.stringify(state.schedule)));
  commitCell(ctx.driverId,ctx.day,'');
  dirty();renderGrid();closePanel();setSaveState('saved');
}

// ── Keyboard shortcuts ────────────────────────────────────────────
document.addEventListener('keydown',function(e){
  var inInput=['INPUT','TEXTAREA','SELECT'].includes(document.activeElement&&document.activeElement.tagName);
  if(e.key==='Escape'){
    closePanel();
    document.getElementById('ctxMenu').style.display='none';
    document.querySelectorAll('.overlay.on').forEach(function(o){o.classList.remove('on');});
  }
  if(e.ctrlKey&&!e.shiftKey&&e.key==='z'){e.preventDefault();if(typeof doUndo==='function')doUndo();}
  if(e.ctrlKey&&e.shiftKey&&(e.key==='z'||e.key==='Z')){e.preventDefault();if(typeof doRedo==='function')doRedo();}
  if(e.ctrlKey&&e.key==='f'){var q=document.getElementById('q');if(q){e.preventDefault();navigate('scheduler');q.focus();q.select();showKbdHint('🔍 Cerca DAS');}}
  if(e.ctrlKey&&e.key==='s'&&!inInput){e.preventDefault();saveAll(false);setSaveState('saved');showKbdHint('💾 Salvato');}
});

// ── Dashboard JS (adapted) ────────────────────────────────────────


