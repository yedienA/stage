// true = alles meteen vrijgespeeld (testen). false = leerlingen verdienen XP, levels, badges en thema's zelf.
// Wisselen van true naar false zet bij het volgende inloggen de spelvoortgang terug naar wat de leerling echt verdiend heeft.
const UNLOCK_ALL=false;

// ===== GAME =====
const GK='stage_game';
// Levels, beloningen en thema's komen uit shared/gameconfig.json en /api/settings (zie initGame in main.js)
let LEVELS=[[0,'Rekruut']],UNLOCKS=[],SKINS=[['default','Avengers',1]],SITE_SKIN='default';
function initGame(cfg,themes,siteSkin){LEVELS=cfg.levels;UNLOCKS=cfg.unlocks;SKINS=themes.map(t=>[t.id,t.name,t.min]);SITE_SKIN=siteSkin||'default'}
const QUESTS=[['apply1','Solliciteer bij 1 bedrijf',g=>g.ev.apply>=1,10],['apply3','Hattrick: 3 sollicitaties vandaag',g=>g.ev.apply>=3,25],['status1','Werk 1 status bij',g=>g.ev.status>=1,5]];
const streak=()=>{const s=new Set(apps.map(a=>a.date));const d=new Date();let n=0;if(!s.has(d.toISOString().slice(0,10)))d.setDate(d.getDate()-1);while(s.has(d.toISOString().slice(0,10))){n++;d.setDate(d.getDate()-1)}return n};
const ACH=[['a1','Eerste missie','1 sollicitatie',()=>apps.length>=1,10],['a5','Team-up','5 sollicitaties',()=>apps.length>=5,20],['a10','Assemble!','10 sollicitaties',()=>apps.length>=10,35],['a20','Infinity-doel','20 sollicitaties',()=>apps.length>=20,70],['i1','Briefing','Eerste interview',()=>apps.some(a=>a.status==='interview'||a.status==='offer'||a.p2),30],['o1','Missie volbracht','Eerste stageplek',()=>apps.some(a=>a.status==='offer'||a.p3),100],['d1','Droombedrijf','Een ★★★-bedrijf',()=>apps.some(a=>a.priority===3),10],['m5','Op ontdekking','Bij 5 steden gesolliciteerd',()=>new Set(apps.map(a=>cityOf(a.location)).filter(Boolean)).size>=5,30],['c1','Alles klaar','Complete checklist',()=>apps.some(a=>a.cx&&a.cx.all),15],['s3','Op een rij','3 dagen op rij gesolliciteerd',()=>streak()>=3,20],['a30','Squadron','30 sollicitaties',()=>apps.length>=30,100],['a50','Halve eeuw','50 sollicitaties',()=>apps.length>=50,160],['i3','Gesprekken op rij','3 interviews',()=>apps.filter(a=>a.status==='interview'||a.status==='offer'||a.p2).length>=3,60],['o2','Dubbele missie','2 stageplekken',()=>apps.filter(a=>a.status==='offer'||a.p3).length>=2,120],['m10','Wereldreiziger','Bij 10 steden gesolliciteerd',()=>new Set(apps.map(a=>cityOf(a.location)).filter(Boolean)).size>=10,70],['s7','Weekstreak','7 dagen op rij gesolliciteerd',()=>streak()>=7,80],['c5','Perfect voorbereid','5 complete checklists',()=>apps.filter(a=>a.cx&&a.cx.all).length>=5,50],['d3','Droomteam','3 droombedrijven',()=>apps.filter(a=>a.priority===3).length>=3,40],['f1','Doorzetter','Een opvolgmail afgevinkt',()=>apps.some(a=>a.chk&&a.chk.mail),10]];
let G={xp:0,ach:{},ev:{d:'',apply:0,status:0,q:{}},skin:'default'}, pending=0, notes=[];
const lvl=xp=>LEVELS.reduce((l,x,i)=>xp>=x[0]?i+1:l,1);
function saveG(){store.set(GK,JSON.stringify(G))}
function rollDay(){if(G.ev.d!==today())G.ev={d:today(),apply:0,status:0,q:{}}}
function gain(n){const v=Math.round(n);G.xp+=v;pending+=v}
function checkQuests(){if(lvl(G.xp)<2)return;if(G.wkDone!==weekKey()&&weekApps()>=5){G.wkDone=weekKey();gain(40);notes.push('Weekmissie')}QUESTS.forEach(q=>{if(!G.ev.q[q[0]]&&q[2](G)){G.ev.q[q[0]]=1;gain(q[3]);notes.push('Missie: '+q[1])}})}
function checkAch(){ACH.forEach(a=>{if(!G.ach[a[0]]&&a[3]()){G.ach[a[0]]=1;gain(a[4]);notes.push('Badge: '+a[1])}})}
function freshGame(){
  G={xp:0,ach:{},ev:{d:'',apply:0,status:0,q:{}},skin:SITE_SKIN};
  apps.forEach(a=>{a.p1=1;G.xp+=10;if(a.status==='interview'||a.status==='offer'){a.p2=1;G.xp+=25}if(a.status==='offer'){a.p3=1;G.xp+=100}});
  save();ACH.forEach(a=>{if(a[3]()){G.ach[a[0]]=1;G.xp+=a[4]}});
}
// G.v: 1 = was vrijgespeeld via UNLOCK_ALL, 2 = echt verdiend
function loadGame(){
  let s=null;try{s=JSON.parse(store.get(GK))}catch(e){}
  const earned=s&&typeof s.xp==='number'&&(UNLOCK_ALL||s.v===2);
  if(earned){G=Object.assign(G,s)}else freshGame();
  if(UNLOCK_ALL){G.xp=Math.max(G.xp,LEVELS[LEVELS.length-1][0]);ACH.forEach(a=>{G.ach[a[0]]=1});G.v=1}else G.v=2;
  rollDay();pending=0;applySkin();saveG();
}
function applySkin(){if(!G.chosen)G.skin=SITE_SKIN;if(!SKINS.some(s=>s[0]===G.skin&&s[2]<=lvl(G.xp)))G.skin=SITE_SKIN;document.documentElement.dataset.skin=G.skin;try{localStorage.setItem('stage_skin',G.skin)}catch(e){}}
function gameEvent(type,a,k,on){
  const before=lvl(G.xp);rollDay();pending=0;notes=[];
  if(type==='apply'){G.ev.apply++;a.p1=1;gain(10);if(a.priority===3)gain(5)}
  if(type==='status'){G.ev.status++;
    if((a.status==='interview'||a.status==='offer')&&!a.p2){a.p2=1;gain(25)}
    if(a.status==='offer'&&!a.p3){a.p3=1;gain(100)}}
  if(type==='chk'){a.cx=a.cx||{};if(on&&!a.cx[k]){a.cx[k]=1;gain(5)}if(CHK.every(c=>a.chk[c[0]])&&!a.cx.all){a.cx.all=1;gain(15);notes.push('Checklist compleet')}}
  if(type==='status'&&a.status==='offer')confetti();
  checkQuests();checkAch();checkQuests();
  const after=lvl(G.xp);applySkin();saveG();
  if(pending)popMsg('+'+pending+' XP'+(notes.length?' · '+notes[0]:''));
  if(after>before){const u=UNLOCKS.filter(x=>x[0]>before&&x[0]<=after).map(x=>x[1]).join(', ');
    $('lvlText').textContent='Level '+after+': '+LEVELS[after-1][1]+(u?' · Vrijgespeeld: '+u:'');$('lvlup').hidden=false;confetti()}
}
function popMsg(m){const p=$('pop');p.textContent=m;p.classList.add('show');clearTimeout(popMsg.h);popMsg.h=setTimeout(()=>p.classList.remove('show'),2600)}
$('lvlup').onclick=()=>{$('lvlup').hidden=true};
function renderGame(){
  const L=lvl(G.xp),cur=LEVELS[L-1],nxt=LEVELS[L];
  const pct=nxt?(G.xp-cur[0])/(nxt[0]-cur[0])*100:100;
  const nu=UNLOCKS.find(u=>u[0]>L);
  const quests=L<2?'<p class="sub">🔒 Bereik level 2 om dagelijkse missies vrij te spelen.</p>'
    :QUESTS.map(q=>`<div class="q ${G.ev.q[q[0]]?'done':''}"><span>${q[1]}</span><b>${G.ev.q[q[0]]?'✔':'+'+q[3]+' XP'}</b></div>`).join('');
  const ach=ACH.map(a=>`<div class="q ${G.ach[a[0]]?'done':'locked'}"><span>${G.ach[a[0]]?'🏅':'🔒'} ${a[1]} <small class="sub">${a[2]}</small></span><b>+${a[4]}</b></div>`).join('');
  const un=UNLOCKS.map(u=>`<div class="q ${L>=u[0]?'done':'locked'}"><span>${L>=u[0]?'✔':'🔒'} ${u[1]} <small class="sub">${u[2]}</small></span><b>Lv ${u[0]}</b></div>`).join('');
  const skins=SKINS.map(s=>`<button class="skin ${G.skin===s[0]?'on':''}" data-skin="${s[0]}" ${s[2]>L?'disabled':''}>${s[1]}</button>`).join('');
  $('game').innerHTML=`<div class="hero"><div class="lvl">${L}</div>
    <div class="hero-info"><div class="rank">${cur[1]}</div>
      <div class="xpbar" role="progressbar" aria-label="XP"><div class="xpfill" style="width:${pct}%"></div></div>
      <div class="sub">${G.xp} XP${nxt?' · nog '+(nxt[0]-G.xp)+' XP tot '+nxt[1]:' · maximaal level bereikt'} · reeks: ${streak()} dag${streak()===1?'':'en'}</div>
      ${nu?`<div class="sub">Volgende beloning (level ${nu[0]}): <b>${nu[1]}</b></div>`:''}
      <div class="skins">${skins}</div></div></div>
    <div class="gcols"><div class="gbox"><h3>Dagelijkse missies</h3>${quests}${L>=2?`<div class="q ${G.wkDone===weekKey()?'done':''}"><span>Weekmissie: 5 sollicitaties (${Math.min(5,weekApps())}/5)</span><b>${G.wkDone===weekKey()?'✔':'+40 XP'}</b></div>`:''}</div>
    <div class="gbox"><h3>Badges</h3>${ach}</div>
    <div class="gbox"><h3>Beloningen</h3>${un}<p class="sub" style="margin-top:8px">XP: +10 per sollicitatie, +25 interview, +100 stageplek, +5 voor een droombedrijf.</p></div></div>`;
}
$('game').addEventListener('click',e=>{const b=e.target.closest('[data-skin]');if(b&&!b.disabled){G.skin=b.dataset.skin;G.chosen=1;applySkin();saveG();renderGame()}});
