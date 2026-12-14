// Hoofdmenu per rol, ongelezen-teller voor de chat en de interesses-keuze bij de eerste start.
const Nav=(()=>{
  const MENU={
    user:[['index.html','Dashboard'],['profile.html','Profiel'],['chat.html','Chat']],
    admin:[['admin.html','Docentenpaneel'],['profile.html','Profielen'],['chat.html','Chat']]
  };
  async function pollUnread(){
    try{
      const {unread}=await Acct.api('GET','/api/chat/conversations');
      const b=document.getElementById('chatBadge');if(!b)return;
      b.textContent=unread;b.hidden=!unread;
    }catch(e){}
  }
  function terms(){
    return new Promise(done=>{
      const o=document.createElement('div');o.className='lvlup';
      o.innerHTML=`<div class="mailp" role="dialog" aria-modal="true" aria-labelledby="tmH"><h2 id="tmH">Gebruiksregels en privacy</h2>
        <p>Voordat je verder gaat: lees de <a href="voorwaarden.html" target="_blank" rel="noopener">gebruiksregels</a> en de <a href="privacy.html" target="_blank" rel="noopener">privacyverklaring</a>. Daarin staat welke gegevens worden opgeslagen, wie ze kan zien en welke rechten je hebt.</p>
        <label class="shr"><input type="checkbox" id="tmOk"> Ik heb de gebruiksregels en de privacyverklaring gelezen en ga akkoord.</label>
        <div class="err" id="tmErr" role="alert"></div>
        <div class="row2"><button class="btn" id="tmGo" type="button">Doorgaan</button><button class="btn ghost" id="tmOut" type="button" style="margin-top:0">Uitloggen</button></div></div>`;
      document.body.appendChild(o);
      o.querySelector('#tmOut').onclick=()=>Acct.logout();
      o.querySelector('#tmGo').onclick=async()=>{
        if(!o.querySelector('#tmOk').checked){o.querySelector('#tmErr').textContent='Vink aan dat je akkoord gaat om verder te gaan.';return}
        try{await Acct.api('POST','/api/terms/accept',{});o.remove();done()}catch(x){o.querySelector('#tmErr').textContent=x.message}
      };
    });
  }
  async function onboarding(){
    let res;try{res=await Acct.api('GET','/api/profile')}catch(e){return}
    if(res.onboarded)return;
    const o=document.createElement('div');o.className='lvlup';
    o.innerHTML=`<div class="mailp"><h2>Welkom! Wat vind je leuk?</h2>
      <p class="sub">Kies je interesses. Je kunt ze later altijd aanpassen op je profiel.</p>
      <div class="chips" id="obChips">${res.options.interests.map(i=>`<button type="button" class="fbtn" data-i="${Acct.esc(i)}" aria-pressed="false">${Acct.esc(i)}</button>`).join('')}</div>
      <div class="err" id="obErr" role="alert"></div>
      <div class="row2"><button class="btn" id="obSave" type="button">Opslaan</button><button class="btn ghost" id="obSkip" type="button" style="margin-top:0">Later kiezen</button></div></div>`;
    document.body.appendChild(o);
    o.querySelector('#obChips').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;b.classList.toggle('on');b.setAttribute('aria-pressed',b.classList.contains('on'))});
    const done=async list=>{
      try{await Acct.api('PUT','/api/profile',{interests:list,onboarded:true});o.remove();Acct.toast(list.length?'Interesses opgeslagen':'Je kunt ze later kiezen op je profiel')}
      catch(x){o.querySelector('#obErr').textContent=x.message}
    };
    o.querySelector('#obSave').onclick=()=>{const l=[...o.querySelectorAll('.fbtn.on')].map(b=>b.dataset.i);if(!l.length){o.querySelector('#obErr').textContent='Kies minimaal één interesse, of kies "Later kiezen".';return}done(l)};
    o.querySelector('#obSkip').onclick=()=>done([]);
  }
  async function init(){
    const el=document.getElementById('nav');if(!el)return;
    let me,skin,site;try{site=await Acct.api('GET','/api/me');me=site.user;skin=site.skin}catch(e){return}
    if(me.mustChange)return;
    let own=null;try{own=localStorage.getItem('stage_skin')}catch(e){}
    Acct.applySkin(skin||(me.role==='admin'&&own?own:site.defaultSkin));
    const here=location.pathname.split('/').pop()||'index.html';
    el.innerHTML=(MENU[me.role]||MENU.user).map(i=>`<a class="navlink ${here===i[0]?'on':''}" href="${i[0]}" ${here===i[0]?'aria-current="page"':''}>${i[1]}${i[0]==='chat.html'?'<span class="nbadge" id="chatBadge" hidden></span>':''}</a>`).join('');
    if(!me.termsOk)await terms();
    pollUnread();setInterval(pollUnread,15000);
    if(me.role==='user')onboarding();
  }
  init();
  return {pollUnread};
})();
