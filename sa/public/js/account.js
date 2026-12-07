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
  return {esc,fmtDT,ago,api,logout,pwDialog};
})();
