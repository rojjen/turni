/* TurniDSP — Ricerca globale + ricerca dashboard
   Estratto dal monolite app.html: stesso scope globale, stesso comportamento.
   Ordine di caricamento definito in app.html (vedi fondo pagina). */
function debouncedSearch(q) {
  clearTimeout(_srTimer);
  if(!q||q.length<2){$d('searchDd').style.display='none';return;}
  _srTimer=setTimeout(()=>doSearch(q),280);
}
async function doSearch(q) {
  const dd=$d('searchDd'); dd.style.display='block';
  dd.innerHTML='<div class="sd-item text-muted" style="pointer-events:none">Ricerca…</div>';
  try {
    const r=await TurniApi.search(q,12);
    const icons={employee:'👤',document:'📄',absence:'🏥'};
    dd.innerHTML=r.results.length
      ? r.results.map(x=>`<a href="${esc(x.url||'#')}" class="sd-item">
          <span class="sd-icon">${icons[x.type]||'📌'}</span>
          <div class="flex-1"><div class="sd-title">${esc(x.title)}</div><div class="sd-sub">${esc(x.subtitle||'')}</div></div>
          <span class="sd-type">${x.type}</span>
        </a>`).join('')
      : '<div class="sd-item text-muted" style="pointer-events:none">Nessun risultato</div>';
  } catch { dd.innerHTML='<div class="sd-item text-muted" style="pointer-events:none">Errore ricerca</div>'; }
}

// ── Users management ──────────────────────────────────────────────
// loadUsers() defined in SPA layer below
// createUser() defined in SPA layer below
// toggleUser() defined in SPA layer below
// resetPw() defined in SPA layer below

// ── Excel/PDF links ───────────────────────────────────────────────

function debouncedGlobalSearch(q) {
  clearTimeout(_gSearchTimer);
  if(!q||q.length<2){document.getElementById('searchDropdown').style.display='none';return;}
  _gSearchTimer = setTimeout(function(){doGlobalSearch(q);}, 280);
}
async function doGlobalSearch(q) {
  var dd = document.getElementById('searchDropdown');
  dd.style.display = 'block';
  dd.innerHTML = '<div class="sd-item" style="pointer-events:none;color:var(--text-muted)">Ricerca…</div>';
  try {
    var r = await TurniApi.search(q, 12);
    var icons = {employee:'👤',document:'📄',absence:'🏥'};
    dd.innerHTML = r.results.length
      ? r.results.map(function(x){
          return '<a href="'+esc(x.url||'#')+'" class="sd-item">'+
            '<span class="sd-icon">'+(icons[x.type]||'📌')+'</span>'+
            '<div class="flex-1"><div class="sd-title">'+esc(x.title)+'</div><div class="sd-sub">'+esc(x.subtitle||'')+'</div></div>'+
            '<span class="sd-type">'+x.type+'</span></a>';
        }).join('')
      : '<div class="sd-item" style="pointer-events:none;color:var(--text-muted)">Nessun risultato</div>';
  } catch {
    dd.innerHTML = '<div class="sd-item" style="pointer-events:none;color:var(--bad)">Errore ricerca</div>';
  }
}

// ── Notifications ─────────────────────────────────────────────────
_notifOpen = false;
