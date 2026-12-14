// Profielpagina: mijn profiel, andere profielen, mijn cv (delen) en cv's die met mij gedeeld zijn.
const $=id=>document.getElementById(id), E=Acct.esc;
let me=null, tab='mine', opts=null;
const TABS={user:[['mine','Mijn profiel'],['people','Leerlingen en docenten'],['cv','Mijn cv'],['shared','Met mij gedeeld'],['blocked','Geblokkeerd'],['privacy','Privacy']],admin:[['mine','Mijn profiel'],['people','Profielen'],['shared','Cv’s gedeeld met mij'],['blocked','Geblokkeerd'],['privacy','Privacy']]};
const fail=e=>Acct.toast(e.message||'Er ging iets mis');
const tags=l=>(l||[]).map(i=>`<span class="tag">${E(i)}</span>`).join(' ')||'<span class="sub">Geen interesses gekozen</span>';
const roleName=r=>r==='admin'?'Docent':'Leerling';

function setTab(t){tab=t;renderTabs();render()}
function renderTabs(){
  $('ptabs').innerHTML=TABS[me.role].map(t=>`<button type="button" class="fbtn ${tab===t[0]?'on':''}" data-tab="${t[0]}">${t[1]}</button>`).join('');
}
$('ptabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b)setTab(b.dataset.tab)});
async function render(){try{({mine:renderMine,people:renderPeople,cv:renderCv,shared:renderShared,blocked:renderBlocked,privacy:renderPrivacy})[tab]()}catch(e){fail(e)}}

/* ----- mijn profiel ----- */
let draft=null;
async function renderMine(){
  const res=await Acct.api('GET','/api/profile');opts=res.options;draft=JSON.parse(JSON.stringify(res.profile));
  paintMine();
}
function paintMine(){
  const p=draft;
  $('pview').innerHTML=`<div class="main"><section class="panel card"><h2>Mijn profiel</h2>
    <div class="phead">${Acct.avatarHtml(p.avatar,72,p.frame?'gold':'')}<div><b style="font-size:1.2rem">${E(me.name)}</b><div class="sub">${roleName(me.role)}${me.className?' · klas '+E(me.className):''}</div>${me.role==='user'?`<span class="tag">Level ${p.level} · ${E(p.levelName)}</span>`:''}</div></div>
    <div class="fg"><label>Profielfoto</label>
      <div class="phead">${Acct.avatarHtml(p.avatar,72)}<div class="acts"><label class="sm pri filebtn">📷 Foto uploaden<input type="file" id="pavatar" accept="image/*" hidden></label>${p.avatar.photo?'<button type="button" class="sm del" data-delavatar="1">🗑 Foto verwijderen</button>':''}</div></div>
      <p class="sub">Je profielfoto zien alleen mensen die je profiel mogen zien (bij een privé profiel: jij en je docenten). Anderen zien dan je avatar hieronder.</p></div>
    <div class="fg"><label>Avatar</label><div class="avgrid">${opts.avatars.map(a=>{const lock=a.min>opts.level;return `<button type="button" class="avbtn ${p.avatar.emoji===a.e?'on':''} ${lock?'lockd':''}" data-av="${E(a.e)}" ${lock?'disabled':''} title="${lock?'Vanaf level '+a.min:''}" aria-label="Avatar ${E(a.e)}${lock?' (vanaf level '+a.min+')':''}">${lock?'🔒':E(a.e)}</button>`}).join('')}</div>
      <div class="swatches">${opts.colors.map(c=>{const lock=c.min>opts.level;return `<button type="button" class="swatch ${p.avatar.color===c.c?'on':''} ${lock?'lockd':''}" data-col="${E(c.c)}" ${lock?'disabled':''} title="${lock?'Vanaf level '+c.min:''}" style="background:${E(c.c)}" aria-label="Kleur ${E(c.c)}${lock?' (vanaf level '+c.min+')':''}"></button>`}).join('')}</div>${me.role==='user'?'<p class="sub" style="margin-top:6px">🔒 Meer avatars en kleuren speel je vrij op het dashboard door te levelen.</p>':''}</div>
    <div class="fg"><label for="pnote">Notitie over jezelf <small class="sub">(<span id="ncount">${p.note.length}</span>/500)</small></label><textarea class="fc" id="pnote" rows="4" maxlength="500" placeholder="Bijv. waar je goed in bent, wat voor stage je zoekt…">${E(p.note)}</textarea></div>
    <div class="fg"><label>Interesses</label><div class="chips" id="pInt">${opts.interests.map(i=>`<button type="button" class="fbtn ${p.interests.includes(i)?'on':''}" data-i="${E(i)}" aria-pressed="${p.interests.includes(i)}">${E(i)}</button>`).join('')}</div></div>
    <div class="fg"><label>Links <small class="sub">(max. 5, bijv. GitHub of portfolio)</small></label><div id="plinks">${p.links.map(linkRow).join('')}</div><button class="sm" type="button" id="addLink">+ Link toevoegen</button></div>
    <fieldset class="vis"><legend>Wie mag je profiel zien?</legend>
      <label><input type="radio" name="vis" value="private" ${p.visibility==='private'?'checked':''}> <b>Privé</b>: alleen jij en je docenten</label>
      <label><input type="radio" name="vis" value="public" ${p.visibility==='public'?'checked':''}> <b>Openbaar</b>: alle leerlingen en docenten die inloggen</label></fieldset>
    <div class="err" id="perr" role="alert"></div>
    <button class="btn" type="button" id="psave">Profiel opslaan</button></section>
  <section class="panel card"><h2>Foto’s</h2><p class="sub" style="margin-bottom:10px">Maximaal 6 foto’s. Ze zijn zichtbaar voor wie je profiel mag zien.</p>
    <div class="photos">${p.photos.map(id=>`<figure><img src="/api/files/${E(id)}" alt="Profielfoto"><button type="button" class="sm del" data-delphoto="${E(id)}">Verwijder</button></figure>`).join('')||'<p class="sub">Nog geen foto’s.</p>'}</div>
    ${p.photos.length<6?'<label class="btn lnk alt filebtn" style="margin-top:12px">Foto toevoegen<input type="file" id="pphoto" accept="image/*" hidden></label>':''}
  </section></div>`;
}
function linkRow(l){return `<div class="linkrow"><input class="fc" data-lt placeholder="Titel" maxlength="40" value="${E(l.title)}"><input class="fc" data-lu type="url" placeholder="https://…" maxlength="300" value="${E(l.url)}"><button type="button" class="sm del" data-rmlink aria-label="Link verwijderen">×</button></div>`}
function readLinks(){return [...document.querySelectorAll('.linkrow')].map(r=>({title:r.querySelector('[data-lt]').value,url:r.querySelector('[data-lu]').value.trim()})).filter(l=>l.url)}
function syncDraft(){
  if(!$('pnote'))return;
  draft.note=$('pnote').value;draft.links=readLinks();
  const v=document.querySelector('input[name=vis]:checked');if(v)draft.visibility=v.value;
}
$('pview').addEventListener('click',async e=>{
  if(tab!=='mine')return;
  const g=a=>e.target.closest('['+a+']');let b;
  try{
    if(b=g('data-av')){syncDraft();draft.avatar.emoji=b.dataset.av;paintMine()}
    else if(b=g('data-col')){syncDraft();draft.avatar.color=b.dataset.col;paintMine()}
    else if(b=g('data-i')){b.classList.toggle('on');b.setAttribute('aria-pressed',b.classList.contains('on'))}
    else if(g('id')&&e.target.id==='addLink'){syncDraft();if(draft.links.length>=5)return Acct.toast('Maximaal 5 links');$('plinks').insertAdjacentHTML('beforeend',linkRow({title:'',url:''}))}
    else if(b=g('data-rmlink')){b.closest('.linkrow').remove()}
    else if(g('data-delavatar')){if(!confirm('Je profielfoto verwijderen?'))return;syncDraft();await Acct.api('DELETE','/api/files/'+draft.avatar.photo);draft.avatar.photo=null;paintMine();Acct.toast('Profielfoto verwijderd')}
    else if(b=g('data-delphoto')){if(!confirm('Deze foto verwijderen?'))return;syncDraft();await Acct.api('DELETE','/api/files/'+b.dataset.delphoto);draft.photos=draft.photos.filter(x=>x!==b.dataset.delphoto);paintMine()}
    else if(e.target.id==='psave'){
      syncDraft();
      const interests=[...document.querySelectorAll('#pInt .fbtn.on')].map(x=>x.dataset.i);
      const r=await Acct.api('PUT','/api/profile',{interests,avatar:draft.avatar,note:draft.note,links:draft.links,visibility:draft.visibility,onboarded:true});
      draft=r.profile;paintMine();Acct.toast('Profiel opgeslagen');
    }
  }catch(x){const el=$('perr');if(el)el.textContent=x.message;else fail(x)}
});
$('pview').addEventListener('input',e=>{if(e.target.id==='pnote')$('ncount').textContent=e.target.value.length});
$('pview').addEventListener('change',async e=>{
  if(e.target.id==='pavatar'){
    try{syncDraft();const img=await Acct.prepAvatar(e.target.files[0]);await Acct.api('POST','/api/upload',{kind:'avatar',name:img.name,data:img.data});
      const r=await Acct.api('GET','/api/profile');draft.avatar.photo=r.profile.avatar.photo;paintMine();Acct.toast('Profielfoto opgeslagen')}
    catch(x){fail(x)}
  }
  if(e.target.id==='pphoto'){
    try{syncDraft();const img=await Acct.prepImage(e.target.files[0]);await Acct.api('POST','/api/upload',{kind:'profile',name:img.name,data:img.data});
      const r=await Acct.api('GET','/api/profile');draft.photos=r.profile.photos;paintMine();Acct.toast('Foto toegevoegd')}
    catch(x){fail(x)}
  }
  if(e.target.id==='cvfile')uploadCv(e.target.files[0]);
});

/* ----- profielen van anderen ----- */
let pq='',pint='';
async function renderPeople(){
  const res=await Acct.api('GET','/api/profiles?'+new URLSearchParams({q:pq,interest:pint}));
  $('pview').innerHTML=`<section class="panel card"><h2>${me.role==='admin'?'Profielen':'Leerlingen en docenten'}</h2>
    <div class="tools"><input class="fc" id="pq" placeholder="Zoek op naam of notitie…" value="${E(pq)}" aria-label="Zoeken">
      <select class="fc" id="pi" style="max-width:200px" aria-label="Interesse"><option value="">Alle interesses</option>${res.interests.map(i=>`<option ${pint===i?'selected':''}>${E(i)}</option>`).join('')}</select></div>
    <div class="pgrid">${res.profiles.map(p=>`<article class="pcard ${p.canView?'':'locked'}">
      <div class="phead">${Acct.avatarHtml(p.avatar,52)}<div><b>${Acct.profileLink(p.id,p.name)}</b><div class="sub">${roleName(p.role)}${p.className?' · '+E(p.className):''}</div></div></div>
      ${p.canView?`<div class="chips">${tags(p.interests)}</div>${p.note?`<p class="pnote">${E(p.note)}</p>`:''}`:'<p class="sub">🔒 Dit profiel is privé.</p>'}
      <div class="acts">${p.canView?`<a class="sm" href="profile.html?id=${encodeURIComponent(p.id)}">👤 Bekijk profiel</a>`:''}<a class="sm" href="chat.html?with=${encodeURIComponent(p.id)}">💬 Bericht</a></div></article>`).join('')||'<p class="empty">Niemand gevonden.</p>'}</div></section>`;
}
$('pview').addEventListener('input',e=>{if(tab==='people'&&e.target.id==='pq'){pq=e.target.value;clearTimeout(renderPeople.h);renderPeople.h=setTimeout(async()=>{await renderPeople();const n=$('pq');n.focus();n.setSelectionRange(pq.length,pq.length)},300)}});
$('pview').addEventListener('change',e=>{if(tab==='people'&&e.target.id==='pi'){pint=e.target.value;renderPeople()}});
/* ----- mijn cv ----- */
let cvq='';
async function uploadCv(file){
  try{const f=await Acct.prepPdf(file);await Acct.api('POST','/api/upload',{kind:'cv',name:f.name,data:f.data});Acct.toast('Cv geüpload');renderCv()}
  catch(x){fail(x)}
}
async function renderCv(){
  const [{cv},{contacts}]=await Promise.all([Acct.api('GET','/api/cv'),Acct.api('GET','/api/contacts')]);
  const up=`<label class="btn lnk alt filebtn">${cv?'Nieuw cv uploaden (vervangt het huidige)':'Cv uploaden (pdf, max. 3 MB)'}<input type="file" id="cvfile" accept="application/pdf,.pdf" hidden></label>`;
  if(!cv){$('pview').innerHTML=`<section class="panel card"><h2>Mijn cv</h2><p class="sub" style="margin-bottom:12px">Upload je cv als pdf. Daarna kies je zelf met wie je het deelt. Zonder jouw keuze ziet niemand je cv, ook je docenten niet.</p>${up}</section>`;return}
  const shared=new Set(cv.shares);
  const row=c=>`<label class="shr"><input type="checkbox" data-share="${E(c.id)}" ${shared.has(c.id)?'checked':''}> ${Acct.avatarHtml(c.avatar,24)} <span>${E(c.name)}${c.className?' <small class="sub">'+E(c.className)+'</small>':''}</span></label>`;
  const q=cvq.toLowerCase(),list=contacts.filter(c=>!q||c.name.toLowerCase().includes(q));
  const docs=list.filter(c=>c.role==='admin'),studs=list.filter(c=>c.role!=='admin');
  $('pview').innerHTML=`<div class="main"><section class="panel card"><h2>Mijn cv</h2>
      <p><b>${E(cv.name)}</b><br><span class="sub">Geüpload ${E(Acct.fmtDT(cv.ts))} · gedeeld met ${cv.shares.length} ${cv.shares.length===1?'persoon':'personen'}</span></p>
      <div class="btnrow"><a class="btn lnk" href="/api/files/${E(cv.id)}">Download mijn cv</a>${up}<button class="btn ghost del" id="cvdel" type="button">Cv verwijderen</button></div></section>
    <section class="panel card"><h2>Delen met</h2>
      <div class="tools"><input class="fc" id="cvq" placeholder="Zoek op naam…" value="${E(cvq)}" aria-label="Zoeken"><button class="sm" type="button" id="cvAllDocs">Alle docenten</button><button class="sm" type="button" id="cvNone">Niemand</button></div>
      <div class="sharelist"><h3 class="sub">Docenten</h3>${docs.map(row).join('')||'<p class="sub">Geen docenten gevonden.</p>'}<h3 class="sub" style="margin-top:10px">Leerlingen</h3>${studs.map(row).join('')||'<p class="sub">Geen leerlingen gevonden.</p>'}</div>
      <button class="btn" id="cvsave" type="button" style="margin-top:12px">Delen opslaan</button></section></div>`;
}
$('pview').addEventListener('input',e=>{if(tab==='cv'&&e.target.id==='cvq'){syncShares();cvq=e.target.value;clearTimeout(renderCv.h);renderCv.h=setTimeout(async()=>{await renderCv();const n=$('cvq');n.focus();n.setSelectionRange(cvq.length,cvq.length)},300)}});
let pendingShares=null;
function syncShares(){if(!pendingShares)pendingShares=new Set();document.querySelectorAll('[data-share]').forEach(c=>{c.checked?pendingShares.add(c.dataset.share):pendingShares.delete(c.dataset.share)})}
$('pview').addEventListener('click',async e=>{
  if(tab!=='cv')return;
  try{
    if(e.target.id==='cvdel'){if(!confirm('Je cv verwijderen? Het wordt ook bij iedereen weggehaald met wie je het deelde.'))return;const {cv}=await Acct.api('GET','/api/cv');await Acct.api('DELETE','/api/files/'+cv.id);pendingShares=null;Acct.toast('Cv verwijderd');renderCv()}
    else if(e.target.id==='cvAllDocs'){const {contacts}=await Acct.api('GET','/api/contacts');const ids=new Set(contacts.filter(c=>c.role==='admin').map(c=>c.id));document.querySelectorAll('[data-share]').forEach(c=>{if(ids.has(c.dataset.share))c.checked=true})}
    else if(e.target.id==='cvNone'){document.querySelectorAll('[data-share]').forEach(c=>c.checked=false);pendingShares=new Set()}
    else if(e.target.id==='cvsave'){
      syncShares();
      // wat niet in beeld is (door zoeken) blijft zoals het was
      const {cv}=await Acct.api('GET','/api/cv');const visible=new Set([...document.querySelectorAll('[data-share]')].map(c=>c.dataset.share));
      const ids=[...cv.shares.filter(id=>!visible.has(id)),...[...document.querySelectorAll('[data-share]')].filter(c=>c.checked).map(c=>c.dataset.share)];
      await Acct.api('PUT','/api/cv/shares',{userIds:ids});pendingShares=null;Acct.toast('Delen opgeslagen');renderCv();
    }
  }catch(x){fail(x)}
});

/* ----- cv's die met mij gedeeld zijn ----- */
async function renderShared(){
  const {cvs}=await Acct.api('GET','/api/cv/shared');
  $('pview').innerHTML=`<section class="panel card"><h2>Cv’s gedeeld met mij</h2>
    ${cvs.length?`<div class="tblwrap"><table class="tbl"><thead><tr><th>Van</th><th>Klas</th><th>Bestand</th><th>Geüpload</th><th></th></tr></thead><tbody>${cvs.map(c=>`<tr><td><div class="phead">${Acct.avatarHtml(c.owner.avatar,32)}<b>${Acct.profileLink(c.owner.id,c.owner.name)}</b></div></td><td>${E(c.owner.className||'')}</td><td>${E(c.name)}</td><td>${E(Acct.fmtDT(c.ts))}</td><td><a class="sm pri" href="/api/files/${E(c.fileId)}">⬇ Download</a> <a class="sm" href="chat.html?with=${encodeURIComponent(c.owner.id)}">💬 Bericht</a></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Er heeft nog niemand een cv met je gedeeld.</p>'}</section>`;
}

/* blokkeerknop op een profielpagina */
async function wireBlock(id,name){
  const btn=$('pBlock');if(!btn)return;
  try{
    const {blocked}=await Acct.api('GET','/api/blocks');
    const upd=()=>{const on=blocked.some(b=>b.id===id);btn.textContent=on?'✅ Deblokkeer':'🚫 Blokkeer';btn.dataset.on=on?'1':''};upd();
    btn.onclick=async()=>{
      try{
        if(btn.dataset.on){await Acct.api('DELETE','/api/blocks/'+id);blocked.splice(blocked.findIndex(b=>b.id===id),1);Acct.toast('Blokkade opgeheven')}
        else{if(!confirm('Weet je zeker dat je '+name+' wilt blokkeren? Jullie kunnen elkaar dan geen berichten meer sturen.'))return;await Acct.api('POST','/api/blocks',{userId:id});blocked.push({id});Acct.toast('Geblokkeerd')}
        upd();
      }catch(x){fail(x)}
    };
  }catch(e){}
}

/* ----- profiel van één persoon (via naam aanklikken) ----- */
async function renderPerson(id){
  $('ptabs').innerHTML='<button type="button" class="sm" id="pBack">← Terug</button>';
  $('pBack').onclick=()=>history.length>1?history.back():(location.href='profile.html');
  let res;
  try{res=await Acct.api('GET','/api/profiles/'+encodeURIComponent(id))}
  catch(e){
    if(e.status===403){
      $('pview').innerHTML=`<section class="panel card"><h2>${E((e.data&&e.data.name)||'Profiel')}</h2><p>🔒 Dit profiel is privé.</p><div class="acts"><a class="sm pri" href="chat.html?with=${encodeURIComponent(id)}">💬 Bericht sturen</a><button class="sm del" type="button" id="pBlock">🚫 Blokkeer</button></div></section>`;wireBlock(id,(e.data&&e.data.name)||'deze persoon');return;
    }
    $('pview').innerHTML='<section class="panel card"><p class="empty">Dit profiel bestaat niet (meer).</p></section>';return;
  }
  const p=res.profile,i=res.info;
  const kv=i?`<div class="kv"><div><span>Gebruikersnaam</span><b>${E(i.username)}</b></div>
    <div><span>Klas</span><b>${i.className?`<a class="plink" href="admin.html?class=${encodeURIComponent(i.classId)}">${E(i.className)}</a>`:'Geen klas'}</b></div>
    <div><span>Laatste login</span><b>${E(Acct.fmtDT(i.lastLogin))}</b></div><div><span>Laatst actief</span><b>${E(Acct.ago(i.lastSeen))}</b></div>
    ${p.role==='user'?`<div><span>Sollicitaties</span><b>${i.apps} (gesprek: ${i.interview}, aanbod: ${i.offer})</b></div>`:''}
    <div><span>Account</span><b>${i.disabled?'uitgeschakeld':'actief'}</b></div></div>`:'';
  $('pview').innerHTML=`<section class="panel card"><div class="phead">${Acct.avatarHtml(p.avatar,96,p.frame?'gold':'')}<div><h2 style="margin:0">${E(p.name)}</h2>
      <div class="sub">${roleName(p.role)}${p.className?' · klas '+E(p.className):''} · profiel ${p.visibility==='public'?'openbaar':'privé'}</div>${p.role==='user'?`<span class="tag">Level ${p.level} · ${E(p.levelName)}</span>`:''}</div></div>
    ${kv}
    <h3 class="sub" style="margin-top:14px">Interesses</h3><div class="chips">${tags(p.interests)}</div>
    ${p.note?`<h3 class="sub" style="margin-top:10px">Notitie</h3><p class="pnote">${E(p.note)}</p>`:''}
    ${p.links.length?`<h3 class="sub" style="margin-top:10px">Links</h3><ul class="plist">${p.links.map(l=>`<li><a href="${E(l.url)}" target="_blank" rel="noopener noreferrer">${E(l.title)}</a></li>`).join('')}</ul>`:''}
    ${p.photos.length?`<h3 class="sub" style="margin-top:10px">Foto’s</h3><div class="photos">${p.photos.map(f=>`<a href="/api/files/${E(f)}" target="_blank" rel="noopener"><img src="/api/files/${E(f)}" alt="Foto van ${E(p.name)}"></a>`).join('')}</div>`:''}
    <div class="acts" style="margin-top:16px"><a class="sm pri" href="chat.html?with=${encodeURIComponent(p.id)}">💬 Bericht sturen</a><button class="sm del" type="button" id="pBlock" data-uid="${E(p.id)}">🚫 Blokkeer</button>${i&&p.role==='user'?`<a class="sm" href="admin.html?user=${encodeURIComponent(p.id)}">📋 Sollicitaties bekijken</a>`:''}</div></section>`;
  wireBlock(id,p.name);
}

/* ----- geblokkeerd ----- */
async function renderBlocked(){
  const {blocked}=await Acct.api('GET','/api/blocks');
  $('pview').innerHTML=`<section class="panel card"><h2>Geblokkeerde mensen</h2>
    <p class="sub" style="margin-bottom:12px">Een geblokkeerde persoon kan je geen berichten sturen, en jij hem of haar ook niet zolang je blokkade bestaat. Je kunt iemand blokkeren in de chat of op het profiel. Docenten zien in het logboek dát je iemand blokkeert, niet waarom.</p>
    ${blocked.length?`<div class="tblwrap"><table class="tbl"><tbody>${blocked.map(b=>`<tr><td><div class="phead">${Acct.avatarHtml(b.avatar,32)}<b>${Acct.profileLink(b.id,b.name)}</b></div></td><td>${roleName(b.role)}</td><td><button class="sm" data-unblock="${E(b.id)}">✅ Deblokkeer</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="empty">Je hebt niemand geblokkeerd.</p>'}</section>`;
}
$('pview').addEventListener('click',async e=>{
  const b=e.target.closest('[data-unblock]');if(!b)return;
  try{await Acct.api('DELETE','/api/blocks/'+b.dataset.unblock);Acct.toast('Blokkade opgeheven');renderBlocked()}catch(x){fail(x)}
});

/* ----- privacy: mijn gegevens en account verwijderen ----- */
function renderPrivacy(){
  $('pview').innerHTML=`<div class="main"><section class="panel card"><h2>Mijn gegevens</h2>
      <p>Je mag weten welke gegevens er van je zijn opgeslagen. Download ze als bestand (account, profiel, sollicitaties, berichten en logboek).</p>
      <div class="btnrow"><a class="btn lnk" href="/api/me/export" download>⬇ Download mijn gegevens</a><a class="btn lnk alt" href="privacy.html">Privacyverklaring</a><a class="btn lnk alt" href="voorwaarden.html">Gebruiksregels</a></div></section>
    <section class="panel card"><h2>Account verwijderen</h2>
      <p>Hiermee verwijder je je account, sollicitaties, profiel, foto’s en cv definitief. Je berichten worden onleesbaar gemaakt. Dit kan niet ongedaan worden gemaakt.</p>
      <form id="delForm" novalidate>
        <div class="fg"><label for="delPw">Je wachtwoord</label><input class="fc" type="password" id="delPw" autocomplete="current-password"></div>
        <div class="fg"><label for="delConf">Typ <b>VERWIJDER</b> om te bevestigen</label><input class="fc" id="delConf" autocomplete="off"></div>
        <div class="err" id="delErr" role="alert"></div>
        <button class="btn del" type="submit">Mijn account verwijderen</button></form></section></div>`;
}
$('pview').addEventListener('submit',async e=>{
  if(e.target.id!=='delForm')return;e.preventDefault();
  if(!confirm('Weet je het zeker? Je account wordt definitief verwijderd.'))return;
  try{await Acct.api('POST','/api/me/delete',{password:$('delPw').value,confirm:$('delConf').value.trim()});location.href='login.html'}
  catch(x){$('delErr').textContent=x.message}
});

/* ----- start ----- */
Acct.wireHeader();
(async()=>{
  try{
    me=(await Acct.api('GET','/api/me')).user;
    if(me.mustChange){location.href='login.html';return}
    $('who').textContent=me.name+(me.className?' · '+me.className:'');
    const pid=new URLSearchParams(location.search).get('id');
    if(pid&&pid!==me.id)renderPerson(pid);else{renderTabs();render()}
  }catch(e){}
})();
