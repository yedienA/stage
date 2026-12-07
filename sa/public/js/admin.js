const $=id=>document.getElementById(id);
const E=Acct.esc;
const LEVELNAMES=['Rekruut','Sidekick','Agent','Held','Avenger','Super Hero','Legende'];
const STATUS={solicited:['Gesolliciteerd','var(--s-solicited)'],interview:['Interview','var(--s-interview)'],offer:['Aanbod','var(--s-offer)'],rejected:['Afgewezen','var(--s-rejected)']};
const ACT={login:'Ingelogd',login_failed:'Mislukte login',logout:'Uitgelogd',password_change:'Wachtwoord gewijzigd',password_change_failed:'Wachtwoord wijzigen mislukt',
  app_add:'Sollicitatie toegevoegd',app_edit:'Sollicitatie gewijzigd',app_delete:'Sollicitatie verwijderd',app_status:'Status gewijzigd',app_checklist:'Checklist',app_import:'Sollicitaties hersteld',
  settings_change:'Opleiding gewijzigd',export_csv:'CSV-export',export_json:'Back-up gemaakt',
  admin_view:'Docent bekeek gegevens',user_create:'Account aangemaakt',user_update:'Account gewijzigd',user_disable:'Account uitgeschakeld',user_enable:'Account geactiveerd',
  user_reset_password:'Wachtwoord gereset',user_delete:'Account verwijderd',logs_export:'Logboek geëxporteerd'};
let users=[], tab='users', detailId=null, uQuery='', uRole='all', uSort='name', logFilter={uid:'',action:'',q:'',from:'',to:''}, logOff=0, logEntries=[], logTotal=0;

function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2600)}
const fail=e=>toast(e.message||'Er ging iets mis');
const nlDate=iso=>iso?new Date(iso).toLocaleDateString('nl-NL',{day:'numeric',month:'short',year:'numeric'}):'';

async function loadUsers(){users=(await Acct.api('GET','/api/admin/users')).users}
function renderSummary(){
  const st=users.filter(u=>u.role==='user'),wk=Date.now()-7*864e5;
  const active=st.filter(u=>u.lastSeen&&new Date(u.lastSeen).getTime()>=wk).length;
  const cards=[['Leerlingen',st.length,'var(--red)'],['Actief afgelopen 7 dagen',active,'var(--s-offer)'],['Nog nooit ingelogd',st.filter(u=>!u.lastLogin).length,'var(--gold)'],
    ['Totaal sollicitaties',st.reduce((a,u)=>a+u.apps,0),'var(--s-solicited)'],['Stageplekken',st.reduce((a,u)=>a+u.offer,0),'var(--s-offer)']];
  $('sum').innerHTML=cards.map(c=>`<div class="stat" style="--c:${c[2]}"><h3>${c[0]}</h3><div class="num">${c[1]}</div></div>`).join('');
}
function setTab(t){
  tab=t;detailId=null;
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  render();
}
async function render(){
  try{
    if(tab==='users'){await loadUsers();renderSummary();detailId?await renderDetail():renderUsers()}
    else if(tab==='logs'){if(!users.length){await loadUsers();renderSummary()}renderLogs();await searchLogs(true)}
    else{renderNew()}
  }catch(e){fail(e)}
}

/* ----- accounts ----- */
function renderUsers(){
  let list=users.filter(u=>(uRole==='all'||u.role===uRole)&&[u.name,u.username].join(' ').toLowerCase().includes(uQuery.toLowerCase()));
  const by={name:(a,b)=>a.name.localeCompare(b.name),activity:(a,b)=>(b.lastActivity||'').localeCompare(a.lastActivity||''),login:(a,b)=>(b.lastLogin||'').localeCompare(a.lastLogin||''),apps:(a,b)=>b.apps-a.apps,quiet:(a,b)=>(a.lastActivity||'').localeCompare(b.lastActivity||'')};
  list.sort(by[uSort]);
  $('view').innerHTML=`<section class="panel card"><h2>Accounts</h2>
    <div class="tools">
      <input class="fc" id="uq" placeholder="Zoek op naam of gebruikersnaam…" value="${E(uQuery)}" aria-label="Zoeken">
      <select class="fc" id="ur" style="max-width:160px" aria-label="Rol">${[['all','Iedereen'],['user','Leerlingen'],['admin','Docenten']].map(o=>`<option value="${o[0]}" ${uRole===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
      <select class="fc" id="us" style="max-width:230px" aria-label="Sorteren">${[['name','Naam A–Z'],['activity','Laatst actief'],['quiet','Langst niet actief'],['login','Laatste login'],['apps','Meeste sollicitaties']].map(o=>`<option value="${o[0]}" ${uSort===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
    </div>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Naam</th><th>Rol</th><th>Laatste login</th><th>Laatst actief</th><th>Logins</th><th>Soll.</th><th>Gesprek</th><th>Stage</th><th>Acties</th></tr></thead><tbody>
    ${list.map(u=>`<tr class="${u.disabled?'dim':''}"><td><b>${E(u.name)}</b><br><span class="sub">${E(u.username)}${u.disabled?' · uitgeschakeld':''}${u.mustChange?' · tijdelijk ww':''}</span></td>
      <td>${u.role==='admin'?'Docent':'Leerling'}</td><td title="${E(Acct.fmtDT(u.lastLogin))}">${E(Acct.ago(u.lastLogin))}</td><td title="${E(Acct.fmtDT(u.lastActivity))}">${E(Acct.ago(u.lastActivity))}</td>
      <td>${u.logins}</td><td>${u.apps}</td><td>${u.interview}</td><td>${u.offer}</td>
      <td class="acts"><button class="sm" data-view="${E(u.id)}">Bekijk</button><button class="sm" data-reset="${E(u.id)}">Reset ww</button><button class="sm" data-toggle="${E(u.id)}">${u.disabled?'Activeer':'Uitschakelen'}</button><button class="sm del" data-del="${E(u.id)}">Verwijder</button></td></tr>`).join('')||'<tr><td colspan="9" class="empty">Geen accounts gevonden.</td></tr>'}
    </tbody></table></div></section>`;
  $('uq').oninput=e=>{uQuery=e.target.value;const p=e.target.selectionStart;renderUsers();const n=$('uq');n.focus();n.setSelectionRange(p,p)};
  $('ur').onchange=e=>{uRole=e.target.value;renderUsers()};
  $('us').onchange=e=>{uSort=e.target.value;renderUsers()};
}
function secretDialog(title,intro,rows){
  const o=document.createElement('div');o.className='lvlup';
  const text=rows.map(r=>r.join('\t')).join('\n');
  o.innerHTML=`<div class="mailp"><h2>${E(title)}</h2><p class="sub">${E(intro)}</p>
    <textarea class="fc mono" rows="${Math.min(14,rows.length+1)}" readonly>${E(text)}</textarea>
    <div class="row2"><button class="btn" id="sdCopy" type="button">Kopieer</button><button class="btn ghost" id="sdClose" type="button" style="margin-top:0">Sluit</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('#sdClose').onclick=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('#sdCopy').onclick=async()=>{const t=o.querySelector('textarea');try{await navigator.clipboard.writeText(t.value)}catch(_){t.select();document.execCommand('copy')}toast('Gekopieerd')};
}
$('view').addEventListener('click',async e=>{
  const g=a=>e.target.closest('['+a+']');
  try{
    let b;
    if(b=g('data-view')){detailId=b.dataset.view;await renderDetail();window.scrollTo(0,0)}
    else if(b=g('data-reset')){
      const u=users.find(x=>x.id===b.dataset.reset);
      if(!confirm('Nieuw tijdelijk wachtwoord voor '+u.name+' aanmaken? Het oude wachtwoord werkt dan niet meer en de leerling wordt overal uitgelogd.'))return;
      const r=await Acct.api('POST','/api/admin/users/'+u.id+'/reset',{});
      secretDialog('Nieuw wachtwoord','Geef dit wachtwoord aan de leerling. Het wordt maar één keer getoond; bij de eerste login kiest de leerling een eigen wachtwoord.',[[u.name,u.username,r.password]]);
      loadUsers();
    }
    else if(b=g('data-toggle')){
      const u=users.find(x=>x.id===b.dataset.toggle);
      await Acct.api('PATCH','/api/admin/users/'+u.id,{disabled:!u.disabled});toast(u.disabled?'Account geactiveerd':'Account uitgeschakeld');await render();
    }
    else if(b=g('data-del')){
      const u=users.find(x=>x.id===b.dataset.del);
      if(!confirm('Account van '+u.name+' en alle sollicitaties definitief verwijderen? Dit kan niet ongedaan worden gemaakt. Het logboek blijft bewaard.'))return;
      await Acct.api('DELETE','/api/admin/users/'+u.id);toast('Account verwijderd');detailId=null;await render();
    }
    else if(b=g('data-back')){detailId=null;render()}
    else if(b=g('data-logs')){logFilter={uid:b.dataset.logs,action:'',q:'',from:'',to:''};setTab('logs')}
  }catch(x){fail(x)}
});

/* ----- details van een leerling ----- */
async function renderDetail(){
  const d=await Acct.api('GET','/api/admin/users/'+detailId),u=d.user;
  const max=Math.max(1,...d.daily.map(x=>x.n));
  const bars=d.daily.map(x=>`<div class="bar" title="${E(nlDate(x.d))}: ${x.n} wijziging${x.n===1?'':'en'}"><i style="height:${Math.round(x.n/max*100)}%"></i></div>`).join('');
  const cards=[['Sollicitaties',u.apps,'var(--red)'],['Wachten',u.solicited,'var(--s-solicited)'],['Gesprek',u.interview,'var(--s-interview)'],['Aanbod',u.offer,'var(--s-offer)'],['Afgewezen',u.rejected,'var(--s-rejected)'],['Level',u.level+' · '+LEVELNAMES[u.level-1],'var(--gold)']];
  const chkL={cv:'CV',brief:'Brief',port:'Portfolio',mail:'Opvolgmail'};
  $('view').innerHTML=`<button class="sm" data-back="1" type="button" style="margin-bottom:14px">← Terug naar accounts</button>
    <section class="panel card" style="margin-bottom:26px"><h2>${E(u.name)} <small class="sub">(${E(u.username)})</small></h2>
      <p class="sub">${u.role==='admin'?'Docent':'Leerling'}${d.cfg?' · '+E(d.cfg.name)+' (crebo '+E(d.cfg.crebo)+')':''} · account aangemaakt ${E(nlDate(u.createdAt))}</p>
      <div class="kv"><div><span>Laatste login</span><b>${E(Acct.fmtDT(u.lastLogin))}</b></div><div><span>Laatst actief</span><b>${E(Acct.fmtDT(u.lastActivity))}</b></div><div><span>Aantal logins</span><b>${u.logins}</b></div><div><span>Wijzigingen 7 / 30 dagen</span><b>${u.act7} / ${u.act30}</b></div><div><span>Laatst opgeslagen</span><b>${E(Acct.fmtDT(d.savedAt))}</b></div></div>
    </section>
    <div class="stats">${cards.map(c=>`<div class="stat" style="--c:${c[2]}"><h3>${c[0]}</h3><div class="num" style="font-size:${String(c[1]).length>4?'1.6rem':'3rem'}">${E(c[1])}</div></div>`).join('')}</div>
    <section class="panel card" style="margin-bottom:26px"><h2>Activiteit laatste 30 dagen</h2><div class="bars" role="img" aria-label="Wijzigingen per dag">${bars}</div><p class="sub">Elke balk is één dag (links oudste, rechts vandaag).</p></section>
    <section class="panel card" style="margin-bottom:26px"><h2>Sollicitaties (alleen lezen)</h2>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Bedrijf</th><th>Functie</th><th>Plaats</th><th>Datum</th><th>Status</th><th>★</th><th>Opvolgen</th><th>Gesprek</th><th>Checklist</th><th>Notities</th></tr></thead><tbody>
      ${d.apps.map(a=>{const s=STATUS[a.status]||STATUS.solicited,ck=Object.keys(chkL).filter(k=>a.chk&&a.chk[k]).map(k=>chkL[k]).join(', ');
        const link=/^https?:\/\//i.test(a.link||'')?` <a href="${E(a.link)}" target="_blank" rel="noopener noreferrer">↗</a>`:'';
        return `<tr><td><b>${E(a.company)}</b>${link}${a.contact?'<br><span class="sub">'+E(a.contact)+'</span>':''}</td><td>${E(a.position)}</td><td>${E(a.location)}</td><td>${E(nlDate(a.date))}</td>
        <td><span class="badge" style="--c:${s[1]};${a.status==='interview'?'color:#000':''}">${s[0]}</span></td><td>${'★'.repeat(a.priority||1)}</td><td>${E(nlDate(a.followup))}</td><td>${a.interviewAt?E(Acct.fmtDT(a.interviewAt)):''}</td><td>${E(ck)}</td><td class="note" title="${E(a.notes)}">${E(a.notes)}</td></tr>`}).join('')||'<tr><td colspan="10" class="empty">Nog geen sollicitaties.</td></tr>'}
      </tbody></table></div></section>
    <section class="panel card"><h2>Recente logboekregels</h2>${logTable(d.recent)}<div class="btnrow" style="max-width:320px"><button class="btn ghost" data-logs="${E(u.id)}" type="button">Volledig logboek van ${E(u.name)}</button></div></section>`;
}

/* ----- logboek ----- */
function logTable(entries){
  return `<div class="tblwrap"><table class="tbl"><thead><tr><th>Tijd</th><th>Gebruiker</th><th>Actie</th><th>Details</th><th>IP</th></tr></thead><tbody>
  ${entries.map(e=>`<tr><td class="nowrap">${E(Acct.fmtDT(e.ts))}</td><td>${E(e.user||'–')}${e.target?'<br><span class="sub">→ '+E(e.target)+'</span>':''}</td><td><span class="tag ${e.action.includes('fail')||e.action==='user_delete'?'bad':''}">${E(ACT[e.action]||e.action)}</span></td><td>${E(e.detail)}</td><td class="sub">${E(e.ip)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Geen regels gevonden.</td></tr>'}
  </tbody></table></div>`;
}
function logQuery(extra){
  const p=new URLSearchParams();
  Object.entries(logFilter).forEach(([k,v])=>{if(v)p.set(k,v)});
  Object.entries(extra||{}).forEach(([k,v])=>p.set(k,v));
  return p.toString();
}
function renderLogs(){
  const f=logFilter;
  $('view').innerHTML=`<section class="panel card"><h2>Logboek</h2>
    <form id="lf" class="logform" novalidate>
      <div class="fg"><label for="lfu">Gebruiker</label><select class="fc" id="lfu"><option value="">Iedereen</option>${users.map(u=>`<option value="${E(u.id)}" ${f.uid===u.id?'selected':''}>${E(u.name)} (${E(u.username)})</option>`).join('')}</select></div>
      <div class="fg"><label for="lfa">Actie</label><select class="fc" id="lfa"><option value="">Alle acties</option>${Object.entries(ACT).map(([k,v])=>`<option value="${k}" ${f.action===k?'selected':''}>${E(v)}</option>`).join('')}</select></div>
      <div class="fg"><label for="lfq">Zoeken</label><input class="fc" id="lfq" value="${E(f.q)}" placeholder="Bedrijf, naam, IP…"></div>
      <div class="fg"><label for="lff">Vanaf</label><input class="fc" type="date" id="lff" value="${E(f.fromD||'')}"></div>
      <div class="fg"><label for="lft">Tot en met</label><input class="fc" type="date" id="lft" value="${E(f.toD||'')}"></div>
      <div class="fg lfbtn"><button class="btn" type="submit">Zoeken</button></div>
    </form>
    <p class="sub" id="logCount" style="margin:10px 0"></p>
    <div id="logTable"></div>
    <div class="btnrow" style="max-width:360px"><button class="btn ghost" id="logMore" type="button" hidden>Meer laden</button><a class="btn lnk alt" id="logCsv" href="#">Exporteer als CSV</a></div>
  </section>`;
  $('lf').addEventListener('submit',e=>{
    e.preventDefault();
    const fd=$('lff').value,td=$('lft').value;
    logFilter={uid:$('lfu').value,action:$('lfa').value,q:$('lfq').value.trim(),fromD:fd,toD:td,
      from:fd?new Date(fd+'T00:00:00').toISOString():'',to:td?new Date(td+'T23:59:59.999').toISOString():''};
    searchLogs(true);
  });
  $('logMore').onclick=()=>searchLogs(false);
}
async function searchLogs(reset){
  try{
    if(reset){logOff=0;logEntries=[]}
    const r=await Acct.api('GET','/api/admin/logs?'+logQuery({limit:100,offset:logOff}));
    logEntries=logEntries.concat(r.entries);logOff=logEntries.length;logTotal=r.total;
    if(!$('logTable'))return;
    $('logTable').innerHTML=logTable(logEntries);
    $('logCount').textContent=logTotal+' regel'+(logTotal===1?'':'s')+' gevonden'+(logEntries.length<logTotal?' (de nieuwste '+logEntries.length+' getoond)':'');
    $('logMore').hidden=logEntries.length>=logTotal;
    $('logCsv').href='/api/admin/logs.csv?'+logQuery();
  }catch(e){fail(e)}
}

/* ----- nieuw account ----- */
function renderNew(){
  $('view').innerHTML=`<div class="main">
  <section class="panel card"><h2>Nieuw account</h2>
    <form id="nf" novalidate>
      <div class="fg"><label for="nn">Naam *</label><input class="fc" id="nn" maxlength="80" autocomplete="off"></div>
      <div class="fg"><label for="nu">Gebruikersnaam *</label><input class="fc" id="nu" maxlength="40" autocomplete="off" autocapitalize="none" placeholder="bijv. jan.devries"></div>
      <div class="row2"><div class="fg"><label for="nr">Rol</label><select class="fc" id="nr"><option value="user">Leerling</option><option value="admin">Docent (admin)</option></select></div>
      <div class="fg"><label for="np">Tijdelijk wachtwoord</label><input class="fc" id="np" autocomplete="off" placeholder="leeg = automatisch"></div></div>
      <div class="err" id="ne" role="alert"></div>
      <button class="btn" type="submit">Account aanmaken</button>
    </form></section>
  <section class="panel card"><h2>Meerdere leerlingen</h2>
    <p class="sub" style="margin-bottom:10px">Eén leerling per regel: <b>Naam; gebruikersnaam</b>. De gebruikersnaam mag je weglaten, dan wordt die automatisch gemaakt (bijv. jan.de.vries). Elke leerling krijgt een eigen tijdelijk wachtwoord.</p>
    <textarea class="fc mono" id="bt" rows="8" placeholder="Jan de Vries&#10;Sara Bakker; sara.b"></textarea>
    <div class="err" id="be" role="alert"></div>
    <button class="btn" id="bb" type="button">Leerlingen aanmaken</button></section></div>`;
  $('nf').addEventListener('submit',async e=>{
    e.preventDefault();$('ne').textContent='';
    try{
      const r=await Acct.api('POST','/api/admin/users',{name:$('nn').value,username:$('nu').value,role:$('nr').value,password:$('np').value});
      secretDialog('Account aangemaakt','Geef deze gegevens aan de gebruiker. Het wachtwoord wordt maar één keer getoond; bij de eerste login kiest de gebruiker een eigen wachtwoord.',[[r.user.name,r.user.username,r.password]]);
      $('nf').reset();
    }catch(x){$('ne').textContent=x.message}
  });
  $('bb').onclick=async()=>{
    $('be').textContent='';
    if(!$('bt').value.trim()){$('be').textContent='Vul minimaal één naam in.';return}
    try{
      const {results}=await Acct.api('POST','/api/admin/users/bulk',{text:$('bt').value,role:'user'});
      const ok=results.filter(r=>r.ok),bad=results.filter(r=>!r.ok);
      secretDialog(ok.length+' account'+(ok.length===1?'':'s')+' aangemaakt','Naam, gebruikersnaam en tijdelijk wachtwoord (maar één keer zichtbaar).'+(bad.length?' Niet gelukt: '+bad.map(b=>b.name+' ('+b.error+')').join('; '):''),ok.map(r=>[r.name,r.username,r.password]));
      $('bt').value=bad.map(b=>b.name+(b.username?'; '+b.username:'')).join('\n');
    }catch(x){$('be').textContent=x.message}
  };
}

/* ----- start ----- */
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)setTab(b.dataset.tab)});
$('pwBtn').onclick=()=>Acct.pwDialog();
$('logoutBtn').onclick=()=>Acct.logout();
$('themeBtn').onclick=()=>{const t=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=t;try{localStorage.setItem('stage_theme',t)}catch(e){}};
(async()=>{
  try{
    const {user}=await Acct.api('GET','/api/me');
    if(user.mustChange){location.href='login.html';return}
    if(user.role!=='admin'){location.href='index.html';return}
    $('who').textContent='Ingelogd als '+(user.name||user.username);
    render();
  }catch(e){}
})();
