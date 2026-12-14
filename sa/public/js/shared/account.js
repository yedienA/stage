// Gedeelde hulpfuncties voor alle pagina's: API-aanroepen, uitloggen, wachtwoord wijzigen.
const Acct=(()=>{
  try{document.documentElement.dataset.theme=localStorage.getItem('stage_theme')||'dark'}catch(e){}
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtDT=iso=>iso?new Date(iso).toLocaleString('nl-NL',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'–';
  const ago=iso=>{
    if(!iso)return 'nooit';
    const m=Math.floor((Date.now()-new Date(iso).getTime())/6e4);
    if(m<1)return 'zojuist';if(m<60)return m+' min geleden';
    const h=Math.floor(m/60);if(h<24)return h+' uur geleden';
    const d=Math.floor(h/24);return d+' dag'+(d===1?'':'en')+' geleden';
  };
  async function api(method,url,body){
    const opt={method,credentials:'same-origin',headers:{}};
    if(method!=='GET'){opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body||{})}
    const r=await fetch(url,opt);
    let j=null;try{j=await r.json()}catch(e){}
    if(r.status===401&&url!=='/api/login'&&!location.pathname.endsWith('login.html')){location.href='login.html'}
    if(!r.ok)throw Object.assign(new Error((j&&j.error)||'Er ging iets mis.'),{status:r.status,data:j});
    return j;
  }
  async function logout(){
    try{if(typeof store!=='undefined'&&store.flush)await store.flush()}catch(e){}
    try{await api('POST','/api/logout',{})}catch(e){}
    location.href='login.html';
  }
  function pwDialog(){
    const o=document.createElement('div');o.className='lvlup';
    o.innerHTML=`<div class="mailp"><h2>Wachtwoord wijzigen</h2>
      <form id="acctPwF" novalidate>
        <div class="fg"><label for="acctPw0">Huidig wachtwoord</label><input class="fc" type="password" id="acctPw0" autocomplete="current-password"></div>
        <div class="fg"><label for="acctPw1">Nieuw wachtwoord (minimaal 8 tekens)</label><input class="fc" type="password" id="acctPw1" autocomplete="new-password"></div>
        <div class="fg"><label for="acctPw2">Nieuw wachtwoord nogmaals</label><input class="fc" type="password" id="acctPw2" autocomplete="new-password"></div>
        <div class="err" id="acctPwE" role="alert"></div>
        <div class="row2"><button class="btn" type="submit">Opslaan</button><button class="btn ghost" type="button" id="acctPwX" style="margin-top:0">Annuleer</button></div>
      </form></div>`;
    document.body.appendChild(o);
    const q=id=>o.querySelector('#'+id),close=()=>o.remove();
    q('acctPw0').focus();
    q('acctPwX').onclick=close;
    o.addEventListener('click',e=>{if(e.target===o)close()});
    q('acctPwF').addEventListener('submit',async e=>{
      e.preventDefault();
      const cur=q('acctPw0').value,n1=q('acctPw1').value,n2=q('acctPw2').value,err=q('acctPwE');
      if(n1!==n2){err.textContent='De twee nieuwe wachtwoorden zijn niet gelijk.';return}
      try{await api('POST','/api/password',{current:cur,next:n1});close();
        const t=document.getElementById('toast');if(t){t.textContent='Wachtwoord gewijzigd';t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2400)}else alert('Wachtwoord gewijzigd')}
      catch(x){err.textContent=x.message}
    });
  }
  /* ----- hulpjes voor alle pagina's ----- */
  const $=id=>document.getElementById(id);
  function toast(m){const t=$('toast');if(!t){alert(m);return}t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2600)}
  const avatarHtml=(a,size,cls)=>{
    a=a||{emoji:'🦸',color:'#ec1d24'};const s=size||40;
    if(a.photo)return `<img class="avatar photo ${cls||''}" src="/api/files/${esc(a.photo)}" alt="" style="--s:${s}px">`;
    return `<span class="avatar ${cls||''}" style="background:${esc(a.color)};--s:${s}px" aria-hidden="true">${esc(a.emoji)}</span>`;
  };
  // Klikbare naam die naar het profiel van die persoon gaat
  const profileLink=(id,name,cls)=>id?`<a class="plink ${cls||''}" href="profile.html?id=${encodeURIComponent(id)}">${esc(name)}</a>`:esc(name);
  const applySkin=s=>{if(s)document.documentElement.dataset.skin=s;else delete document.documentElement.dataset.skin};
  try{applySkin(localStorage.getItem('stage_skin'))}catch(e){}
  const linkify=t=>esc(t).replace(/(https?:\/\/.+?)(?=\s|&quot;|&#39;|&lt;|&gt;|$)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});
  // Foto verkleinen in de browser (max 1280 px, jpeg). Dat scheelt opslag en haalt locatiegegevens uit de foto.
  async function prepImage(file){
    if(!file||!/^image\//.test(file.type))throw new Error('Kies een afbeelding (jpg, png, webp of gif).');
    const bmp=await createImageBitmap(file),sc=Math.min(1,1280/Math.max(bmp.width,bmp.height));
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(bmp.width*sc));cv.height=Math.max(1,Math.round(bmp.height*sc));
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(bmp,0,0,cv.width,cv.height);
    const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.82));
    return {name:file.name.replace(/\.\w+$/,'')+'.jpg',data:await b64(blob)};
  }
  // Profielfoto: vierkant bijsnijden (midden) en verkleinen naar 400 px
  async function prepAvatar(file){
    if(!file||!/^image\//.test(file.type))throw new Error('Kies een afbeelding (jpg, png, webp of gif).');
    const bmp=await createImageBitmap(file),side=Math.min(bmp.width,bmp.height),sx=(bmp.width-side)/2,sy=(bmp.height-side)/2;
    const cv=document.createElement('canvas');cv.width=cv.height=400;
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,400,400);cx.drawImage(bmp,sx,sy,side,side,0,0,400,400);
    const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.85));
    return {name:'profielfoto.jpg',data:await b64(blob)};
  }
  async function prepPdf(file){
    if(!file||(file.type!=='application/pdf'&&!/\.pdf$/i.test(file.name)))throw new Error('Kies een pdf-bestand.');
    if(file.size>3e6)throw new Error('Het cv is te groot (maximaal 3 MB).');
    return {name:file.name,data:await b64(file)};
  }
  // Voettekst met privacy- en gebruiksregels, en een 'ga naar de inhoud'-link voor toetsenbordgebruikers
  function decorate(){
    if(!document.querySelector('.skip')){
      const t=document.querySelector('main,#view,#pview,#stats,.chatwrap,#loginCard,.legal');
      if(t){t.id=t.id||'main-content';t.setAttribute('tabindex','-1');
        const s=document.createElement('a');s.className='skip';s.href='#'+t.id;s.textContent='Ga naar de inhoud';document.body.prepend(s)}
    }
    if(!document.querySelector('.sitefooter')){
      const f=document.createElement('footer');f.className='sitefooter';
      f.innerHTML='<a href="privacy.html">Privacyverklaring</a> · <a href="voorwaarden.html">Gebruiksregels</a> · Stage Assemble';
      const sc=document.querySelector('body > script');sc?document.body.insertBefore(f,sc):document.body.appendChild(f);
    }
  }
  decorate();
  function wireHeader(){
    const t=$('themeBtn');if(t)t.onclick=()=>{const v=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=v;try{localStorage.setItem('stage_theme',v)}catch(e){}};
    const p=$('pwBtn');if(p)p.onclick=pwDialog;
    const l=$('logoutBtn');if(l)l.onclick=logout;
    const k=$('skinBtn');
    if(k)api('GET','/api/settings').then(st=>{
      const themes=st.themes,name=()=>(themes.find(t=>t.id===(document.documentElement.dataset.skin||st.defaultSkin))||themes[0]).name;
      const upd=()=>{k.textContent='Thema: '+name()};upd();
      k.onclick=()=>{
        const cur=themes.findIndex(t=>t.id===(document.documentElement.dataset.skin||st.defaultSkin)),n=themes[(cur+1)%themes.length];
        applySkin(n.id);try{localStorage.setItem('stage_skin',n.id)}catch(e){}upd();
      };
    }).catch(()=>{k.hidden=true});
  }
  return {esc,fmtDT,ago,api,logout,pwDialog,toast,avatarHtml,profileLink,applySkin,linkify,prepImage,prepAvatar,prepPdf,wireHeader};
})();
