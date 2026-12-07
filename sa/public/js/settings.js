// ===== INSTELLINGEN =====
const CFG0={name:'Software Developer',crebo:'25998',term:'softwarebedrijf'};
let cfg={...CFG0};
function loadCfg(){try{const s=JSON.parse(store.get('stage_cfg'));if(s&&s.name&&/^\d{4,6}$/.test(s.crebo))cfg={...CFG0,...s}}catch(e){}}
function applyCfg(){
  document.querySelectorAll('[data-cfg]').forEach(el=>{el.textContent=cfg[el.dataset.cfg]});
  $('hdrSub').textContent=cfg.name+' · CREBO '+cfg.crebo+' · jouw missie: een stageplek';
  document.title='Stage Assemble – '+cfg.name;
}
function saveCfg(next){cfg=next;store.set('stage_cfg',JSON.stringify(cfg));applyCfg();renderMap();newTip();$('cfgBox').hidden=true;toast('Opleiding opgeslagen')}
$('cfgBtn').onclick=()=>{$('cfgName').value=cfg.name;$('cfgCrebo').value=cfg.crebo;$('cfgTerm').value=cfg.term;$('cfgErr').textContent='';$('cfgBox').hidden=false;$('cfgName').focus()};
$('cfgCancel').onclick=()=>{$('cfgBox').hidden=true};
$('cfgBox').onclick=e=>{if(e.target===$('cfgBox'))$('cfgBox').hidden=true};
$('cfgSave').onclick=()=>{
  const name=$('cfgName').value.trim(),crebo=$('cfgCrebo').value.trim(),term=$('cfgTerm').value.trim()||name;
  if(!name){$('cfgErr').textContent='Vul de naam van je opleiding in.';return}
  if(!/^\d{4,6}$/.test(crebo)){$('cfgErr').textContent='De crebo-code bestaat uit 4 tot 6 cijfers.';return}
  saveCfg({name,crebo,term});
};
$('cfgReset').onclick=()=>saveCfg({...CFG0});

// ===== AUTOMATISCH OPLEIDING ZOEKEN =====
const KNOWN={'25998':{name:'Software Developer',term:'softwarebedrijf'},'25999':{name:'Medewerker ICT',term:'ICT-bedrijf'}};
async function lookupCrebo(c){
  if(KNOWN[c])return {...KNOWN[c],src:'tabel'};
  try{
    const sample=window.claude&&await window.claude.use('sample');
    if(!sample)return null;
    const r=await sample.json('Wat is de officiële naam van de Nederlandse mbo-kwalificatie met crebocode '+c+'? Antwoord alleen met JSON in dit formaat: {"name":"naam","term":"zoekwoord"}. Het zoekwoord is een kort Nederlands woord om op Google Maps bedrijven te vinden waar iemand met deze opleiding stage kan lopen, bijvoorbeeld softwarebedrijf. Weet je het niet zeker, antwoord dan {"name":null,"term":null}.');
    if(r&&typeof r.name==='string'&&r.name.trim())return {name:r.name.trim().slice(0,60),term:String(r.term||r.name).trim().slice(0,40),src:'claude'};
  }catch(e){}
  return null;
}
$('cfgCrebo').addEventListener('input',()=>{if($('cfgCrebo').value.trim()!==cfg.crebo){$('cfgName').value='';$('cfgTerm').value=''}});
$('cfgSave').onclick=async()=>{
  const crebo=$('cfgCrebo').value.trim();
  let name=$('cfgName').value.trim(),term=$('cfgTerm').value.trim(),src='';
  if(!/^\d{4,6}$/.test(crebo)){$('cfgErr').textContent='De crebo-code bestaat uit 4 tot 6 cijfers.';return}
  if(!name){
    $('cfgErr').textContent='Opleiding zoeken…';$('cfgSave').disabled=true;
    const f=await lookupCrebo(crebo);
    $('cfgSave').disabled=false;$('cfgErr').textContent='';
    if(f){name=f.name;term=term||f.term;src=f.src}else{name='Crebo '+crebo;term=term||'stagebedrijf';src='none'}
  }
  if(!term)term=(KNOWN[crebo]||{}).term||name;
  saveCfg({name,crebo,term});
  if(src==='claude')toast('Gevonden: '+name+'. Dit is door Claude gezocht, controleer het op Stagemarkt.');
  else if(src==='none')toast('Opleiding niet gevonden. Vul de naam zelf in via Opleiding.');
};
