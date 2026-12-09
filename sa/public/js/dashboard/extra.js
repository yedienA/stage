// ===== EXTRA =====
const CHK=[['cv','CV'],['brief','Brief'],['port','Portfolio'],['mail','Opvolgmail']];
const weekKey=()=>{const d=new Date();d.setDate(d.getDate()-((d.getDay()+6)%7));return d.toISOString().slice(0,10)};
const weekApps=()=>apps.filter(a=>a.date>=weekKey()).length;
function confetti(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const cols=['#ec1d24','#f5c518','#2f6fed','#4cb944','#ffffff'];
  for(let i=0;i<70;i++){const c=document.createElement('i');c.className='confetti';c.style.left=Math.random()*100+'vw';c.style.background=cols[i%5];c.style.animationDelay=Math.random()*.6+'s';c.style.animationDuration=(1.8+Math.random()*1.4)+'s';document.body.appendChild(c);setTimeout(()=>c.remove(),3600)}
}
function renderAgenda(){
  const now=Date.now();
  const up=apps.filter(a=>a.interviewAt&&new Date(a.interviewAt).getTime()>=now-36e5).sort((a,b)=>a.interviewAt.localeCompare(b.interviewAt));
  $('agenda').innerHTML=up.length?`<div class="agenda"><b>Komende gesprekken</b>${up.map(a=>{
    const dd=Math.ceil((new Date(a.interviewAt).getTime()-now)/864e5);
    const when=dd<=0?'Vandaag!':dd===1?'Morgen':'over '+dd+' dagen';
    return `<div><strong>${esc(a.company)}</strong> – ${new Date(a.interviewAt).toLocaleString('nl-NL',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} (${when})</div>`}).join('')}</div>`:'';
}
function openMail(id){
  const a=apps.find(x=>x.id===id);if(!a)return;
  const aanhef=a.contact&&!a.contact.includes('@')?'Beste '+a.contact:'Geachte heer/mevrouw';
  const follow=a.status==='solicited'&&days(a.date)>=7;
  $('mailText').value=follow
  ?`Onderwerp: Opvolging sollicitatie ${a.position} – [jouw naam]\n\n${aanhef},\n\nOp ${fmt(a.date)} heb ik gesolliciteerd naar de stageplek ${a.position} bij ${a.company}. Ik wil graag weten of mijn sollicitatie goed is aangekomen en of u nog aanvullende informatie van mij nodig heeft.\n\nIk ben nog steeds erg geïnteresseerd en kom graag langs voor een kennismaking.\n\nMet vriendelijke groet,\n[jouw naam]\n[telefoonnummer]`
  :`Onderwerp: Sollicitatie ${a.position} – [jouw naam]\n\n${aanhef},\n\nGraag solliciteer ik naar de stageplek ${a.position} bij ${a.company}${a.location?' in '+a.location:''}. Ik volg de opleiding ${cfg.name} (CREBO ${cfg.crebo}) en zoek een stage waarin ik mijn kennis in de praktijk kan brengen en veel kan leren van ervaren collega’s.\n\n[Vertel in twee zinnen waarom dit bedrijf bij je past en welke talen of tools je kent.]\n\nIn de bijlage vindt u mijn cv. Ik kom graag langs voor een kennismaking.\n\nMet vriendelijke groet,\n[jouw naam]\n[telefoonnummer]`;
  $('mailBox').hidden=false;
}
$('list').addEventListener('change',e=>{
  const id=e.target.dataset.chk;if(!id)return;
  const a=apps.find(x=>x.id===id);if(!a)return;
  a.chk=a.chk||{};a.chk[e.target.dataset.k]=e.target.checked;
  gameEvent('chk',a,e.target.dataset.k,e.target.checked);save();renderAll();
});
$('list').addEventListener('click',e=>{const b=e.target.closest('[data-mail]');if(b)openMail(b.dataset.mail)});
$('mailClose').onclick=()=>{$('mailBox').hidden=true};
$('mailBox').onclick=e=>{if(e.target===$('mailBox'))$('mailBox').hidden=true};
$('mailCopy').onclick=async()=>{const t=$('mailText');try{await navigator.clipboard.writeText(t.value)}catch(_){t.select();document.execCommand('copy')}toast('Mail gekopieerd')};
