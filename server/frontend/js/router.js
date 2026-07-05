/* TurniDSP — SPA Router
   Estratto dal monolite app.html: stesso scope globale, stesso comportamento.
   Ordine di caricamento definito in app.html (vedi fondo pagina). */
// ── SPA Router ───────────────────────────────────────────────────
// One workspace: Scheduler (which now also contains the overview strip
// formerly known as "Dashboard"). Employees / Reports / Settings remain
// separate sections reachable from the sidebar, but they all share the
// exact same shell — header, sidebar, theme, and TurniApi state.
var _currentSection   = 'scheduler';
var _workspaceInited  = false;
var _reportsInited    = false;
var _employeesInited  = false;

var SECTION_TITLES = {
  scheduler: 'Workspace',
  employees: 'People',
  reports:   'Analytics',
  settings:  'Settings',
};

function navigate(section, opts) {
  opts = opts || {};
  _currentSection = section;

  // Show/hide top-level sections
  document.querySelectorAll('.spa-section').forEach(function(el) {
    el.classList.toggle('active', el.id === 'sec-' + section);
  });

  // Update sidebar nav links
  document.querySelectorAll('.nav-item[data-section]').forEach(function(b) {
    var isActive = b.dataset.section === section;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-current', isActive ? 'page' : 'false');
  });

  // Update header title
  document.getElementById('pageTitle').textContent = SECTION_TITLES[section] || section;
  document.getElementById('pageSubtitle').textContent = '';

  var workspaceHeader = document.getElementById('workspaceHeader');
  var schedSubnav      = document.getElementById('sched-subnav');
  var planToolbar       = document.getElementById('planToolbar');

  if (section === 'scheduler') {
    workspaceHeader.style.display = 'flex';
    schedSubnav.style.display     = 'block';
    if (planToolbar) planToolbar.style.display = '';

    // Boot the workspace (overview strip + scheduler engine) exactly once.
    // After that, both halves are always live in the DOM — no re-init,
    // no page switch, just one continuous scroll surface.
    if (!_workspaceInited) {
      _workspaceInited = true;
      bootWorkspaceOverview();
      // loadMonth() è già stato invocato dal bridge auth a parse-time (DB-first)
    } else {
      refreshOverview();
    }

    // Apply any filters passed in from an overview widget click
    if (opts.branch) {
      teamFiliale = opts.branch;
      ensureTeamFiliale();
    }
    if (opts.filterStatus) {
      var fs = document.getElementById('fStato');
      if (fs) fs.value = opts.filterStatus;
    }
    // Only call refreshAll if state is already loaded (non-DB-first path)
    if (!DB_SYNC) refreshAll();

  } else if (section === 'employees') {
    workspaceHeader.style.display = 'none';
    schedSubnav.style.display     = 'none';
    if (!_employeesInited) {
      _employeesInited = true;
      bootPeople();
    }

  } else if (section === 'reports') {
    workspaceHeader.style.display = 'none';
    schedSubnav.style.display     = 'none';
    if (!_reportsInited) {
      _reportsInited = true;
      renderReportCharts();
    }

  } else if (section === 'settings') {
    workspaceHeader.style.display = 'none';
    schedSubnav.style.display     = 'none';
    loadUsers();

  } else {
    workspaceHeader.style.display = 'none';
    schedSubnav.style.display     = 'none';
  }

  // Update browser URL without reload
  try { history.pushState({ section: section }, '', '#' + section); } catch(e) {}
}

// Handle browser back/forward
window.addEventListener('popstate', function(e) {
  var section = (e.state && e.state.section) || location.hash.replace('#', '') || 'scheduler';
  navigate(section);
});

// ── Workspace overview: collapse / expand the KPI+Alerts strip ───
var _overviewCollapsed = false;
function toggleOverview() {
  _overviewCollapsed = !_overviewCollapsed;
  var body = document.getElementById('overviewBody');
  var btn  = document.getElementById('overviewToggle');
  if (body) body.style.display = _overviewCollapsed ? 'none' : '';
  if (btn)  btn.textContent = (_overviewCollapsed ? '▸' : '▾') + ' Riepilogo';
}

// ── Jump from the sidebar straight to the overview strip ─────────
function scrollToOverview() {
  // Make sure we're on the scheduler workspace first
  if (_currentSection !== 'scheduler') navigate('scheduler');
  if (_overviewCollapsed) toggleOverview();
  var el = document.getElementById('workspaceOverview');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.querySelectorAll('#sched-subnav .nav-item[data-v]').forEach(function(b) {
    b.classList.toggle('active', b.dataset.v === 'overview');
  });
}

// ── Click a KPI/alert/DSP row in the overview strip → filter the board ──
// No page switch needed anymore: scheduler and overview share one screen,
// so this just sets the filter and scrolls the board into view.
function openSchedulerWithFilter(filterStatus) {
  if (_currentSection !== 'scheduler') navigate('scheduler');
  var fs = document.getElementById('fStato');
  if (fs) { fs.value = filterStatus; renderGrid(); }
  var board = document.getElementById('boardOuter');
  if (board) board.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Scheduler sub-view navigation ────────────────────────────────
function schedSetView(v) {
  setView(v);
  // Update sidebar scheduler sub-nav
  document.querySelectorAll('#sched-subnav .nav-item[data-v]').forEach(function(b) {
    b.classList.toggle('active', b.dataset.v === v);
  });
  var planToolbar = document.getElementById('planToolbar');
  if (planToolbar) planToolbar.style.display = v === 'plan' ? '' : 'none';
}

// ── setSaveState (SPA version - updates both places) ─────────────
function setSaveState(st) {
  var el1 = document.getElementById('saveState');
  var el2 = document.getElementById('schedSaveState');
  var ns  = document.getElementById('navSync');
  var text = '';
  if (st === 'saving') text = '⏳ salvataggio…';
  else if (st === 'saved')  text = '✓ salvato ' + new Date().toLocaleTimeString('it-IT', {hour:'2-digit',minute:'2-digit'});
  else if (st === 'error')  text = '✗ errore DB';
  else if (st === 'queued') text = '⏳ in coda…';
  else if (st === 'local')  text = '💾 locale';
  if (el1) el1.textContent = text;
  if (el2) el2.textContent = text;
  if (ns && DB_SYNC) {
    ns.textContent = st==='saved'?'🟢 DB OK': st==='error'?'🔴 DB errore':'🔵 In sync…';
  }
}

// ── saveAll override for SPA ──────────────────────────────────────
var _origSaveAll = saveAll;
saveAll = function(manual) {
  setSaveState(DB_SYNC ? 'queued' : 'local');
  if (manual) toast(DB_SYNC ? 'Salvataggio in corso…' : 'Dati salvati in locale');
  if (DB_SYNC) { clearTimeout(dbSyncTimer); dbSyncTimer = setTimeout(saveMonthToDB, 1200); }
  else { try { localStorage.setItem(lsKey(YM), JSON.stringify(state)); } catch(_) {} }
};

// ── setView override (SPA toolbar sync) ──────────────────────────
var _origSetViewSPA = setView;
setView = function(v) {
  _origSetViewSPA(v);
  var planToolbar = document.getElementById('planToolbar');
  if (planToolbar) planToolbar.style.display = v === 'plan' ? '' : 'none';
};

// ── Autosave indicator ────────────────────────────────────────────
var _autoTimer = null;
function showAutosave(st) {
  var el = document.getElementById('autosaveIndicator');
  var icon = document.getElementById('autosaveIcon');
  var txt  = document.getElementById('autosaveText');
  if (!el) return;
  el.className = 'show ' + st;
  if (st==='saving') { icon.textContent='⏳'; txt.textContent='Salvataggio…'; }
  else if (st==='saved') { icon.textContent='✓'; txt.textContent='Salvato'; }
  else if (st==='error') { icon.textContent='✗'; txt.textContent='Errore salvataggio'; }
  clearTimeout(_autoTimer);
  _autoTimer = setTimeout(function(){ el.classList.remove('show'); }, 2200);
}


function showKbdHint(msg) {
  var el = document.getElementById('kbdHint');
  if (!el) return; el.textContent = msg; el.classList.add('show');
  clearTimeout(_hintTimer); _hintTimer = setTimeout(function(){ el.classList.remove('show'); }, 1400);
}


// ── Undo/Redo — implementazione reale (era un wrapper difensivo verso
//    funzioni mai definite: i pulsanti restavano disabilitati per sempre) ──
var UNDO_MAX = 50;
var undoStack = [], redoStack = [];
function pushUndo(snapshot) { undoStack.push(snapshot); if (undoStack.length > UNDO_MAX) undoStack.shift(); redoStack = []; updateUndoBar(); }
function snapshotSchedule() { return JSON.parse(JSON.stringify(state.schedule)); }
function doUndo() { if (!undoStack.length) return; redoStack.push(snapshotSchedule()); state.schedule = undoStack.pop(); dirty(); renderGrid(); updateUndoBar(); showKbdHint('\u21a9 Annullato'); toast('Modifica annullata'); }
function doRedo() { if (!redoStack.length) return; undoStack.push(snapshotSchedule()); state.schedule = redoStack.pop(); dirty(); renderGrid(); updateUndoBar(); showKbdHint('\u21aa Ripetuto'); toast('Modifica ripetuta'); }
function updateUndoBar() { var bar=document.getElementById('undoBar'),u=document.getElementById('undoBtn'),r=document.getElementById('redoBtn'); if(!bar)return; bar.classList.toggle('show', !!(undoStack.length||redoStack.length)); if(u)u.disabled=!undoStack.length; if(r)r.disabled=!redoStack.length; }
function spaDoUndo() { doUndo(); }
function spaDoRedo() { doRedo(); }

// ── showWorkspace(name): API pubblica del router (nessun reload) ──
function showWorkspace(name) {
  var map = { dashboard:'scheduler', workspace:'scheduler', scheduler:'scheduler',
              employees:'employees', people:'employees',
              reports:'reports', analytics:'reports',
              forecast:'scheduler', settings:'settings' };
  var section = map[name] || 'scheduler';
  navigate(section);
  if (name === 'dashboard') setTimeout(function(){ if (typeof scrollToOverview==='function') scrollToOverview(); }, 60);
  if (name === 'forecast')  setTimeout(function(){ if (typeof schedSetView==='function') schedSetView('cov'); }, 60);
}
