// Chat: docentenkanaal en privéberichten. Nieuwe berichten worden elke paar seconden opgehaald.
const $=id=>document.getElementById(id), E=Acct.esc;
let blockState={on:false,uid:null,name:''}, me=null, convs=[], contacts=[], cur=null, curMeta=null, lastSig='', pendingFile=null;
const fail=e=>Acct.toast(e.message||'Er ging iets mis');
const hm=iso=>new Date(iso).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'});
const day=iso=>new Date(iso).toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'});

async function loadConvs(){
  const r=await Acct.api('GET','/api/chat/conversations');convs=r.conversations;paintConvs();
  const b=document.getElementById('chatBadge');if(b){b.textContent=r.unread;b.hidden=!r.unread}
}
function paintConvs(){
  $('convs').innerHTML=convs.map(c=>`<button type="button" class="conv ${cur===c.conv?'on':''}" data-conv="${E(c.conv)}">
    ${c.type==='teachers'?'<span class="avatar" style="background:var(--gold);--s:36px;color:#000">👩‍🏫</span>':Acct.avatarHtml(c.avatar,36)}
    <span class="cinfo"><b>${E(c.name)}</b><small>${c.last?(c.last.mine?'Jij: ':'')+E(c.last.text).slice(0,40):'Nog geen berichten'}</small></span>
    ${c.unread?`<span class="nbadge">${c.unread}</span>`:''}</button>`).join('')||'<p class="sub">Nog geen gesprekken.</p>';
}
function fillSelect(){
  $('newConv').innerHTML='<option value="">Kies iemand…</option>'+contacts.map(c=>`<option value="${E(c.id)}">${E(c.name)} (${c.role==='admin'?'docent':'leerling'}${c.className?', '+E(c.className):''})</option>`).join('');
}
async function openConv(conv){
  cur=conv;lastSig='';pendingFile=null;$('pending').hidden=true;
  document.body.classList.add('inchat');
  $('composer').hidden=false;
  await poll(true);paintConvs();$('msgText').focus();
}
async function poll(force){
  if(!cur||(document.hidden&&!force))return;
  try{
    const r=await Acct.api('GET','/api/chat/messages?conv='+encodeURIComponent(cur));
    curMeta=r.other;
    $('chatTitle').innerHTML=r.other?`${Acct.avatarHtml(r.other.avatar,40)}<div><b>${Acct.profileLink(r.other.id,r.other.name)}</b><div class="sub">${r.other.role==='admin'?'Docent':'Leerling'} · <a class="plink" href="profile.html?id=${encodeURIComponent(r.other.id)}">profiel bekijken</a></div></div>`:'<div><b>Docentenchat</b><div class="sub">Alleen zichtbaar voor docenten</div></div>';
    $('chatNote').textContent=r.other?'Dit gesprek is privé: alleen jij en '+r.other.name+' kunnen het lezen.':'';
    blockState={on:r.blockedByMe,uid:r.other?r.other.id:null,name:r.other?r.other.name:''};
    const bb=$('blockBtn');bb.hidden=!r.other;bb.textContent=r.blockedByMe?'✅ Deblokkeer':'🚫 Blokkeer';
    $('composer').hidden=!r.canSend;
    if(!r.canSend)$('chatNote').textContent=r.blockedByMe?'Je hebt deze persoon geblokkeerd. Deblokkeer om weer te kunnen chatten.':'Je kunt deze persoon geen berichten sturen.';
    const sig=JSON.stringify([r.canSend,r.blockedByMe,r.messages.map(m=>[m.id,m.del])]);
    if(sig===lastSig)return;lastSig=sig;
    const box=$('msgs'),near=box.scrollHeight-box.scrollTop-box.clientHeight<80||force;
    let prevDay='';
    box.innerHTML=r.messages.map(m=>{
      const d=day(m.ts),sep=d!==prevDay?`<div class="daysep">${E(d)}</div>`:'';prevDay=d;
      const body=m.del?'<em class="sub">Bericht verwijderd</em>':`${m.text?`<div>${Acct.linkify(m.text)}</div>`:''}${m.file?`<a href="/api/files/${E(m.file)}" target="_blank" rel="noopener"><img class="chatimg" src="/api/files/${E(m.file)}" alt="Foto in chat"></a>`:''}`;
      return sep+`<div class="bubble ${m.mine?'mine':''}">${!m.mine&&cur==='teachers'?`<b class="from">${Acct.profileLink(m.from,m.fromName)}</b>`:''}${body}<small>${hm(m.ts)}${m.mine&&!m.del?` · <button type="button" class="lnkbtn" data-delmsg="${m.id}">verwijder</button>`:''}</small></div>`;
    }).join('')||'<p class="empty">Nog geen berichten. Zeg hoi!</p>';
    if(near)box.scrollTop=box.scrollHeight;
  }catch(e){if(e.status===404){cur=null;$('composer').hidden=true;$('msgs').innerHTML='<p class="empty">Dit gesprek bestaat niet.</p>'}}
}
$('convs').addEventListener('click',e=>{const b=e.target.closest('[data-conv]');if(b)openConv(b.dataset.conv)});
$('newConv').addEventListener('change',e=>{if(e.target.value){openConv(e.target.value);e.target.value=''}});
$('blockBtn').onclick=async()=>{
  try{
    if(blockState.on){await Acct.api('DELETE','/api/blocks/'+blockState.uid);Acct.toast('Blokkade opgeheven')}
    else{if(!confirm('Weet je zeker dat je '+blockState.name+' wilt blokkeren? Jullie kunnen elkaar dan geen berichten meer sturen.'))return;await Acct.api('POST','/api/blocks',{userId:blockState.uid});Acct.toast('Geblokkeerd')}
    lastSig='';poll(true);
  }catch(x){fail(x)}
};
$('backList').onclick=()=>document.body.classList.remove('inchat');
$('msgs').addEventListener('click',async e=>{
  const b=e.target.closest('[data-delmsg]');if(!b||!confirm('Dit bericht verwijderen?'))return;
  try{await Acct.api('DELETE','/api/chat/messages/'+b.dataset.delmsg);lastSig='';poll(true)}catch(x){fail(x)}
});
$('msgFile').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    Acct.toast('Foto uploaden…');const img=await Acct.prepImage(f);
    const r=await Acct.api('POST','/api/upload',{kind:'chat',name:img.name,data:img.data});
    pendingFile=r.id;$('pending').hidden=false;$('pending').innerHTML='📷 Foto klaar om te versturen <button type="button" class="lnkbtn" id="dropFile">annuleer</button>';
  }catch(x){fail(x)}
});
$('pending').addEventListener('click',e=>{if(e.target.id==='dropFile'){pendingFile=null;$('pending').hidden=true}});
async function send(){
  const text=$('msgText').value.trim();if((!text&&!pendingFile)||!cur)return;
  try{
    await Acct.api('POST','/api/chat/messages',{conv:cur,text,file:pendingFile});
    $('msgText').value='';pendingFile=null;$('pending').hidden=true;lastSig='';await poll(true);loadConvs();
  }catch(x){fail(x)}
}
$('composer').addEventListener('submit',e=>{e.preventDefault();send()});
$('msgText').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}});

Acct.wireHeader();
(async()=>{
  try{
    me=(await Acct.api('GET','/api/me')).user;
    if(me.mustChange){location.href='login.html';return}
    $('who').textContent=me.name;
    contacts=(await Acct.api('GET','/api/contacts')).contacts;fillSelect();
    await loadConvs();
    const w=new URLSearchParams(location.search).get('with');
    if(w)openConv(w);
    setInterval(()=>{poll();loadConvs()},4000);
  }catch(e){}
})();
