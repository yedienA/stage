const KEY='stage_applications', GOAL='stage_goal', THEME='stage_theme';
const STATUS={
  solicited:{t:'Gesolliciteerd',c:'var(--s-solicited)'},
  interview:{t:'Interview',c:'var(--s-interview)'},
  offer:{t:'Aanbod',c:'var(--s-offer)'},
  rejected:{t:'Afgewezen',c:'var(--s-rejected)'}
};
let apps=[], filter='all', editId=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const days=d=>Math.floor((Date.now()-new Date(d).getTime())/864e5);
const fmt=d=>d?new Date(d).toLocaleDateString('nl-NL',{day:'numeric',month:'short',year:'numeric'}):'';
// Gegevens van de ingelogde leerling staan op de server. Alleen het thema blijft lokaal.
const SERVER_KEYS=['stage_applications','stage_goal','stage_game','stage_cfg'];
const store={
  cache:{}, timer:null, dirty:false,
  get(k){
    if(SERVER_KEYS.includes(k))return k in this.cache?this.cache[k]:null;
    try{return localStorage.getItem(k)}catch(e){return null}
  },
  set(k,v){
    if(SERVER_KEYS.includes(k)){
      this.cache[k]=v;this.dirty=true;
      clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),800);
    }else{try{localStorage.setItem(k,v)}catch(e){}}
  },
  async flush(){
    if(!this.dirty)return;
    clearTimeout(this.timer);this.dirty=false;
    const j=(k,d)=>{try{const v=JSON.parse(this.cache[k]);return v==null?d:v}catch(e){return d}};
    const data={apps:j('stage_applications',[]),goal:j('stage_goal',null),game:j('stage_game',null),cfg:j('stage_cfg',null)};
    try{await Acct.api('PUT','/api/data',{data})}
    catch(e){this.dirty=true;if(e.status!==401)toast('Opslaan mislukt, nieuwe poging volgt…');this.timer=setTimeout(()=>this.flush(),5000)}
  }
};
addEventListener('pagehide',()=>{
  if(store.dirty){
    const j=(k,d)=>{try{const v=JSON.parse(store.cache[k]);return v==null?d:v}catch(e){return d}};
    fetch('/api/data',{method:'PUT',keepalive:true,credentials:'same-origin',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({data:{apps:j('stage_applications',[]),goal:j('stage_goal',null),game:j('stage_game',null),cfg:j('stage_cfg',null)}})});
  }
});
function save(){store.set(KEY,JSON.stringify(apps))}
function load(){
  try{apps=JSON.parse(store.get(KEY)||'[]')}catch(e){apps=[]}
  if(!Array.isArray(apps))apps=[];
}
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2400)}
const needsFollow=a=>a.status==='solicited'&&((a.followup&&a.followup<=today())||(!a.followup&&days(a.date)>=7));

function renderStats(){
  const n=apps.length,c=s=>apps.filter(a=>a.status===s).length;
  const follow=apps.filter(needsFollow).length;
  const rate=n?Math.round(c('offer')/n*100):0;
  const cards=[
    ['Totaal gesolliciteerd',n,'var(--red)',''],
    ['Wachten op reactie',c('solicited'),'var(--s-solicited)',''],
    ['In gesprek',c('interview'),'var(--s-interview)',''],
    ['Stageplekken',c('offer'),'var(--s-offer)',''],
    ['Succespercentage',rate+'%','var(--muted)',''],
    ['Opvolgen!',follow,'var(--gold)',follow?'alert':'']
  ];
  $('stats').innerHTML=cards.map(x=>`<div class="stat ${x[3]}" style="--c:${x[2]}"><h3>${x[0]}</h3><div class="num">${x[1]}</div></div>`).join('');
  const goal=Math.max(1,parseInt(store.get(GOAL))||20);
  $('goalInput').value=goal;
  $('goalFill').style.width=Math.min(100,n/goal*100)+'%';
  $('goalText').textContent=n+' / '+goal;
}

function renderFilters(){
  const opts=[['all','Alles',apps.length],...Object.entries(STATUS).map(([k,v])=>[k,v.t,apps.filter(a=>a.status===k).length])];
  $('filters').innerHTML=opts.map(o=>`<button type="button" class="fbtn ${filter===o[0]?'on':''}" data-f="${o[0]}">${o[1]} (${o[2]})</button>`).join('');
}

function renderList(){
  const q=$('search').value.trim().toLowerCase(), sort=$('sort').value;
  let list=apps.filter(a=>(filter==='all'||a.status===filter)&&
    [a.company,a.position,a.location,a.contact,a.notes].join(' ').toLowerCase().includes(q));
  list.sort((a,b)=>sort==='old'?a.date.localeCompare(b.date):sort==='prio'?(b.priority-a.priority)||b.date.localeCompare(a.date):sort==='name'?a.company.localeCompare(b.company):b.date.localeCompare(a.date));
  if(!list.length){
    $('list').innerHTML=apps.length
      ?`<div class="empty"><span class="num">Geen resultaten</span>Pas je zoekopdracht of filter aan.</div>`
      :`<div class="empty"><span class="num">Nog geen missies</span>Voeg links je eerste sollicitatie toe en begin met bijhouden.</div>`;
    return;
  }
  $('list').innerHTML=list.map(a=>{
    const st=STATUS[a.status]||STATUS.solicited, due=needsFollow(a);
    const link=/^https?:\/\//i.test(a.link||'')?`<a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">vacature ↗</a>`:'';
    return `<article class="item s-${esc(a.status)} ${due?'due':''}" style="--c:${st.c}">
      <div class="top">
        <div><div class="co">${esc(a.company)}${link}</div>
          <div class="sub">${esc(a.position)}${a.location?' – '+esc(a.location):''}</div></div>
        <span class="badge">${st.t}</span>
      </div>
      <div class="tags">
        <span>${'★'.repeat(a.priority||1)}</span>
        <span>Gesolliciteerd: ${fmt(a.date)} (${days(a.date)} d geleden)</span>
        ${a.contact?`<span>Contact: ${esc(a.contact)}</span>`:''}
        ${a.followup?`<span>Opvolgen: ${fmt(a.followup)}</span>`:''}
        ${a.interviewAt?`<span class="warn">Gesprek: ${new Date(a.interviewAt).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span>`:''}
        ${due?'<span class="warn">Tijd om op te volgen!</span>':''}
      </div>
      <div class="chk">${CHK.map(c=>`<label><input type="checkbox" data-chk="${esc(a.id)}" data-k="${c[0]}" ${a.chk&&a.chk[c[0]]?'checked':''}> ${c[1]}</label>`).join('')}</div>
      ${a.notes?`<div class="notes">${esc(a.notes)}</div>`:''}
      <div class="acts">
        <select data-id="${esc(a.id)}" aria-label="Status wijzigen">
          ${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${a.status===k?'selected':''}>${v.t}</option>`).join('')}
        </select>
        <button class="sm" data-mail="${esc(a.id)}">${due?'Opvolgmail':'Mail'}</button>
        <button class="sm" data-edit="${esc(a.id)}">Bewerk</button>
        <button class="sm del" data-del="${esc(a.id)}">Verwijder</button>
      </div>
    </article>`}).join('');
}
function renderAll(){renderStats();renderFilters();renderList();renderGame();renderAgenda();renderMap()}

function resetForm(){
  $('form').reset();editId=null;
  $('dateApplied').value=today();
  $('formTitle').textContent='Nieuwe missie toevoegen';
  $('submitBtn').textContent='Sollicitatie toevoegen';
  $('cancelEdit').hidden=true;
  $('companyErr').textContent=$('positionErr').textContent='';
}

$('form').addEventListener('submit',e=>{
  e.preventDefault();
  const company=$('company').value.trim(), position=$('position').value.trim();
  $('companyErr').textContent=company?'':'Vul een bedrijfsnaam in.';
  $('positionErr').textContent=position?'':'Vul een functie in.';
  if(!company||!position)return;
  const data={company,position,location:$('location').value.trim(),date:$('dateApplied').value||today(),
    status:$('status').value,priority:+$('priority').value,contact:$('contact').value.trim(),
    followup:$('followup').value,interviewAt:$('interviewAt').value,link:$('link').value.trim(),notes:$('notes').value.trim()};
  if(editId){
    const a=apps.find(x=>x.id===editId); if(a)Object.assign(a,data);
    toast('Sollicitatie opgeslagen');
  }else{
    apps.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),...data});
    toast('Sollicitatie toegevoegd');gameEvent('apply',apps[0]);newTip();
  }
  save();resetForm();renderAll();
});
$('cancelEdit').onclick=resetForm;

$('list').addEventListener('change',e=>{
  const id=e.target.dataset.id; if(!id)return;
  const a=apps.find(x=>x.id===id); if(!a)return;
  a.status=e.target.value;gameEvent('status',a);save();renderAll();
  toast(a.status==='offer'?'Gefeliciteerd, stageplek binnen!':'Status bijgewerkt');
});
$('list').addEventListener('click',e=>{
  const ed=e.target.closest('[data-edit]'), del=e.target.closest('[data-del]');
  if(ed){
    const a=apps.find(x=>x.id===ed.dataset.edit); if(!a)return;
    editId=a.id;
    ['company','position','location','status','priority','contact','followup','interviewAt','link','notes'].forEach(k=>$(k).value=a[k]??'');
    $('dateApplied').value=a.date;
    $('formTitle').textContent='Missie bewerken';
    $('submitBtn').textContent='Wijzigingen opslaan';
    $('cancelEdit').hidden=false;
    $('company').scrollIntoView({behavior:'smooth',block:'center'});$('company').focus();
  }
  if(del&&confirm('Weet je zeker dat je deze sollicitatie wilt verwijderen?')){
    apps=apps.filter(x=>x.id!==del.dataset.del);save();renderAll();toast('Verwijderd');
  }
});
$('filters').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){filter=b.dataset.f;renderFilters();renderList()}});
$('search').addEventListener('input',renderList);
$('sort').addEventListener('change',renderList);
$('goalInput').addEventListener('change',e=>{store.set(GOAL,String(Math.max(1,parseInt(e.target.value)||20)));renderStats()});
