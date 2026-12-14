// Accounts en het detailscherm van één gebruiker.
let uQuery='', uRole='all', uClass='all', uSort='name';

function renderUsers(){
  let list=S.users.filter(u=>(uRole==='all'||u.role===uRole)&&(uClass==='all'||(uClass==='none'?!u.classId:u.classId===uClass))&&[u.name,u.username].join(' ').toLowerCase().includes(uQuery.toLowerCase()));
  const by={name:(a,b)=>a.name.localeCompare(b.name),activity:(a,b)=>(b.lastActivity||'').localeCompare(a.lastActivity||''),login:(a,b)=>(b.lastLogin||'').localeCompare(a.lastLogin||''),apps:(a,b)=>b.apps-a.apps,quiet:(a,b)=>(a.lastActivity||'').localeCompare(b.lastActivity||'')};
  list.sort(by[uSort]);
  $('view').innerHTML=`<section class="panel card"><h2>Accounts</h2>
    <div class="tools">
      <input class="fc" id="uq" placeholder="Zoek op naam of gebruikersnaam…" value="${E(uQuery)}" aria-label="Zoeken">
      <select class="fc" id="ur" style="max-width:150px" aria-label="Rol">${[['all','Iedereen'],['user','Leerlingen'],['admin','Docenten']].map(o=>`<option value="${o[0]}" ${uRole===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
      <select class="fc" id="uc" style="max-width:170px" aria-label="Klas"><option value="all">Alle klassen</option><option value="none" ${uClass==='none'?'selected':''}>Zonder klas</option>${classOptions(uClass)}</select>
      <select class="fc" id="us" style="max-width:210px" aria-label="Sorteren">${[['name','Naam A–Z'],['activity','Laatst actief'],['quiet','Langst niet actief'],['login','Laatste login'],['apps','Meeste sollicitaties']].map(o=>`<option value="${o[0]}" ${uSort===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
    </div>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Naam</th><th>Rol</th><th>Klas</th><th>Laatste login</th><th>Laatst actief</th><th>Logins</th><th>Soll.</th><th>Gesprek</th><th>Stage</th><th>Acties</th></tr></thead><tbody>
    ${list.map(u=>`<tr class="${u.disabled?'dim':''}"><td><b>${Acct.profileLink(u.id,u.name)}</b><br><span class="sub">${E(u.username)}${u.disabled?' · uitgeschakeld':''}${u.mustChange?' · tijdelijk ww':''}</span></td>
      <td>${u.role==='admin'?'Docent':'Leerling'}</td>
      <td>${u.role==='admin'?'<span class="sub">–</span>':`<select class="fc mini" data-setclass="${E(u.id)}" aria-label="Klas van ${E(u.name)}">${classOptions(u.classId,'Geen klas')}</select>`}</td>
      <td title="${E(Acct.fmtDT(u.lastLogin))}">${E(Acct.ago(u.lastLogin))}</td><td title="${E(Acct.fmtDT(u.lastActivity))}">${E(Acct.ago(u.lastActivity))}</td>
      <td>${u.logins}</td><td>${u.apps}</td><td>${u.interview}</td><td>${u.offer}</td>
      <td class="acts"><button class="sm pri" data-view="${E(u.id)}">📋 Gegevens</button><a class="sm" href="profile.html?id=${E(u.id)}">👤 Profiel</a><button class="sm" data-role="${E(u.id)}">${u.role==='admin'?'⬇ Maak leerling':'⭐ Maak docent'}</button><button class="sm" data-reset="${E(u.id)}">🔑 Reset ww</button><button class="sm" data-toggle="${E(u.id)}">${u.disabled?'✅ Activeer':'⏸ Uitschakelen'}</button><button class="sm del" data-del="${E(u.id)}">🗑 Verwijder</button></td></tr>`).join('')||'<tr><td colspan="10" class="empty">Geen accounts gevonden.</td></tr>'}
    </tbody></table></div></section>`;
  $('uq').oninput=e=>{uQuery=e.target.value;const p=e.target.selectionStart;renderUsers();const n=$('uq');n.focus();n.setSelectionRange(p,p)};
  $('ur').onchange=e=>{uRole=e.target.value;renderUsers()};
  $('uc').onchange=e=>{uClass=e.target.value;renderUsers()};
  $('us').onchange=e=>{uSort=e.target.value;renderUsers()};
}

$('view').addEventListener('change',async e=>{
  const id=e.target.dataset.setclass;if(!id)return;
  try{await Acct.api('PATCH','/api/admin/users/'+id,{classId:e.target.value||null});toast('Klas bijgewerkt');await render()}catch(x){fail(x);render()}
});
$('view').addEventListener('click',async e=>{
  const g=a=>e.target.closest('['+a+']');
  try{
    let b;
    if(b=g('data-view')){S.detailId=b.dataset.view;S.detailFrom=S.tab;await renderDetail();window.scrollTo(0,0)}
    else if(b=g('data-reset')){
      const u=S.users.find(x=>x.id===b.dataset.reset);
      if(!confirm('Nieuw tijdelijk wachtwoord voor '+u.name+' aanmaken? Het oude wachtwoord werkt dan niet meer en de gebruiker wordt overal uitgelogd.'))return;
      const r=await Acct.api('POST','/api/admin/users/'+u.id+'/reset',{});
      secretDialog('Nieuw wachtwoord','Geef dit wachtwoord aan de gebruiker. Het wordt maar één keer getoond; bij de eerste login kiest de gebruiker een eigen wachtwoord.',[[u.name,u.username,r.password]]);
    }
    else if(b=g('data-role')){
      const u=S.users.find(x=>x.id===b.dataset.role),toAdmin=u.role!=='admin';
      if(!confirm(toAdmin?u.name+' wordt docent (admin): kan alle leerlingen, klassen, thema’s en het logboek beheren. Doorgaan?':u.name+' wordt weer leerling. Doorgaan?'))return;
      await Acct.api('PATCH','/api/admin/users/'+u.id,{role:toAdmin?'admin':'user'});toast(toAdmin?'Docentrechten gegeven':'Docentrechten ingetrokken');await render();
    }
    else if(b=g('data-toggle')){
      const u=S.users.find(x=>x.id===b.dataset.toggle);
      await Acct.api('PATCH','/api/admin/users/'+u.id,{disabled:!u.disabled});toast(u.disabled?'Account geactiveerd':'Account uitgeschakeld');await render();
    }
    else if(b=g('data-del')){
      const u=S.users.find(x=>x.id===b.dataset.del);
      if(!confirm('Account van '+u.name+' en alle sollicitaties, profiel en cv definitief verwijderen? Dit kan niet ongedaan worden gemaakt. Het logboek blijft bewaard.'))return;
      await Acct.api('DELETE','/api/admin/users/'+u.id);toast('Account verwijderd');S.detailId=null;await render();
    }
    else if(g('data-back')){S.detailId=null;setTab(S.detailFrom||'users')}
    else if(b=g('data-logs')){logFilter={uid:b.dataset.logs,action:'',q:'',from:'',to:''};setTab('logs')}
  }catch(x){fail(x)}
});

async function renderDetail(){
  const d=await Acct.api('GET','/api/admin/users/'+S.detailId),u=d.user,pr=d.profile;
  const max=Math.max(1,...d.daily.map(x=>x.n));
  const bars=d.daily.map(x=>`<div class="bar" title="${E(nlDate(x.d))}: ${x.n} wijziging${x.n===1?'':'en'}"><i style="height:${Math.round(x.n/max*100)}%"></i></div>`).join('');
  const cards=[['Sollicitaties',u.apps,'var(--red)'],['Wachten',u.solicited,'var(--s-solicited)'],['Gesprek',u.interview,'var(--s-interview)'],['Aanbod',u.offer,'var(--s-offer)'],['Afgewezen',u.rejected,'var(--s-rejected)'],['Level',u.level+' · '+u.levelName,'var(--gold)']];
  const chkL={cv:'CV',brief:'Brief',port:'Portfolio',mail:'Opvolgmail'};
  $('view').innerHTML=`<button class="sm" data-back="1" type="button" style="margin-bottom:14px">← Terug</button>
    <section class="panel card" style="margin-bottom:26px"><div class="phead">${Acct.avatarHtml(pr.avatar,64)}<div><h2 style="margin:0">${E(u.name)} <small class="sub">(${E(u.username)})</small></h2><div class="acts" style="margin-top:6px"><a class="sm" href="profile.html?id=${E(u.id)}">👤 Profiel</a><a class="sm" href="chat.html?with=${E(u.id)}">💬 Bericht</a></div>
      <p class="sub">${u.role==='admin'?'Docent':'Leerling'}${u.className?' · klas '+E(u.className):''}${d.cfg?' · '+E(d.cfg.name)+' (crebo '+E(d.cfg.crebo)+')':''} · account aangemaakt ${E(nlDate(u.createdAt))}</p></div></div>
      <div class="chips" style="margin-top:8px">${tagList(pr.interests)} <span class="tag">${pr.visibility==='public'?'profiel openbaar':'profiel privé'}</span></div>
      ${pr.note?`<p class="pnote">${E(pr.note)}</p>`:''}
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
