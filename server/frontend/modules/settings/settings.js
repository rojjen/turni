/* TurniDSP — Settings (gestione utenti)
   Estratto dal monolite app.html: stesso scope globale, stesso comportamento.
   Ordine di caricamento definito in app.html (vedi fondo pagina). */
// ── User management ───────────────────────────────────────────────
async function loadUsers(){
  try{
    var rows=await TurniApi.users();
    var rl=function(r){return {admin:'Admin',osm:'OSM',hr_manager:'HR Manager',team_leader:'Team Leader'}[r]||r;};
    var fmtTs2=function(d){return d?new Date(d).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'}):'—';};
    document.getElementById('usersTbl').innerHTML='<thead><tr><th>Username</th><th>Nome</th><th>Ruolo</th><th>Stato</th><th>Ultimo accesso</th><th></th></tr></thead><tbody>'+
      rows.map(function(u){return '<tr><td><b>'+esc(u.username)+'</b></td><td>'+esc(u.full_name||'')+'</td>'+
        '<td>'+rl(u.role)+'</td>'+
        '<td><span class="badge '+(u.active?'b-ok':'b-warn')+'">'+(u.active?'attivo':'disattivo')+'</span></td>'+
        '<td style="font-size:.78rem;color:var(--text-muted)">'+fmtTs2(u.last_login)+'</td>'+
        '<td style="display:flex;gap:5px"><button class="btn ghost sm" onclick="toggleUser('+u.id+','+!u.active+')">'+(u.active?'Disattiva':'Attiva')+'</button>'+
        '<button class="btn ghost sm" onclick="resetPw('+u.id+')">Reset pw</button></td></tr>';
      }).join('')+'</tbody>';
  } catch(e){document.getElementById('usersTbl').innerHTML='<tbody><tr><td class="text-muted">'+esc(e.message)+'</td></tr></tbody>';}
}
async function createUser(){
  var $m=document.getElementById('nuMsg');$m.textContent='';
  var branch_ids=Array.from(document.getElementById('nuBranches').selectedOptions).map(function(o){return +o.value;});
  var payload={username:document.getElementById('nuUser').value.trim(),password:document.getElementById('nuPass').value,full_name:document.getElementById('nuName').value.trim(),role:document.getElementById('nuRole').value,branch_ids:branch_ids};
  if(!payload.username||!payload.password){$m.style.color='var(--bad)';$m.textContent='Username e password obbligatori.';return;}
  try{await TurniApi.createUser(payload);$m.style.color='var(--ok)';$m.textContent='Account creato.';document.getElementById('nuUser').value='';document.getElementById('nuPass').value='';document.getElementById('nuName').value='';loadUsers();}
  catch(e){$m.style.color='var(--bad)';$m.textContent=e.message;}
}
async function toggleUser(id,active){try{await TurniApi.updateUser(id,{active});toast(active?'Utente attivato':'Disattivato');loadUsers();}catch(e){toast(e.message,'bad');}}
async function resetPw(id){var pw=prompt('Nuova password:');if(!pw)return;try{await TurniApi.updateUser(id,{password:pw});toast('Password aggiornata');}catch(e){toast(e.message,'bad');}}

// ── Init: boot dashboard on start, handle hash ────────────────────
