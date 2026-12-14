// Docentenpaneel: gedeelde staat en hulpfuncties.
const $=id=>document.getElementById(id), E=Acct.esc;
const LEVELNAMES=['Rekruut','Sidekick','Agent','Held','Avenger','Super Hero','Legende'];
const STATUS={solicited:['Gesolliciteerd','var(--s-solicited)'],interview:['Interview','var(--s-interview)'],offer:['Aanbod','var(--s-offer)'],rejected:['Afgewezen','var(--s-rejected)']};
const ACT={login:'Ingelogd',login_failed:'Mislukte login',logout:'Uitgelogd',password_change:'Wachtwoord gewijzigd',password_change_failed:'Wachtwoord wijzigen mislukt',
  app_add:'Sollicitatie toegevoegd',app_edit:'Sollicitatie gewijzigd',app_delete:'Sollicitatie verwijderd',app_status:'Status gewijzigd',app_checklist:'Checklist',app_import:'Sollicitaties hersteld',
  settings_change:'Opleiding gewijzigd',export_csv:'CSV-export',export_json:'Back-up gemaakt',
  profile_update:'Profiel gewijzigd',profile_visibility:'Profiel zichtbaarheid',cv_upload:'Cv geüpload',cv_share:'Cv gedeeld',cv_unshare:'Cv-delen ingetrokken',cv_delete:'Cv verwijderd',
  class_create:'Klas aangemaakt',class_update:'Klas hernoemd',class_delete:'Klas verwijderd',class_assign:'In klas gezet',class_remove:'Uit klas gehaald',
  admin_view:'Docent bekeek gegevens',user_create:'Account aangemaakt',user_update:'Account gewijzigd',user_disable:'Account uitgeschakeld',user_enable:'Account geactiveerd',
  user_reset_password:'Wachtwoord gereset',user_delete:'Account verwijderd',logs_export:'Logboek geëxporteerd',
  user_block:'Iemand geblokkeerd',user_unblock:'Blokkade opgeheven',terms_accept:'Akkoord met voorwaarden',data_export:'Eigen gegevens gedownload',theme_update:'Thema aangepast',settings_update:'Instellingen gewijzigd'};
const S={users:[],classes:[],tab:'users',detailId:null,detailFrom:'users',focus:null};
const toast=Acct.toast, fail=e=>toast(e.message||'Er ging iets mis');
const nlDate=iso=>iso?new Date(iso).toLocaleDateString('nl-NL',{day:'numeric',month:'short',year:'numeric'}):'';
const tagList=l=>(l||[]).map(i=>`<span class="tag">${E(i)}</span>`).join(' ')||'<span class="sub">geen interesses gekozen</span>';
const classOptions=(sel,none)=>(none?`<option value="">${none}</option>`:'')+S.classes.map(c=>`<option value="${E(c.id)}" ${sel===c.id?'selected':''}>${E(c.name)}</option>`).join('');

async function loadAll(){
  const [u,c]=await Promise.all([Acct.api('GET','/api/admin/users'),Acct.api('GET','/api/admin/classes')]);
  S.users=u.users;S.classes=c.classes;
}
function renderSummary(){
  const st=S.users.filter(u=>u.role==='user'),wk=Date.now()-7*864e5;
  const active=st.filter(u=>u.lastSeen&&new Date(u.lastSeen).getTime()>=wk).length;
  const cards=[['Leerlingen',st.length,'var(--red)'],['Klassen',S.classes.length,'var(--gold)'],['Actief afgelopen 7 dagen',active,'var(--s-offer)'],['Nog nooit ingelogd',st.filter(u=>!u.lastLogin).length,'var(--gold)'],
    ['Totaal sollicitaties',st.reduce((a,u)=>a+u.apps,0),'var(--s-solicited)'],['Stageplekken',st.reduce((a,u)=>a+u.offer,0),'var(--s-offer)']];
  $('sum').innerHTML=cards.map(c=>`<div class="stat" style="--c:${c[2]}"><h3>${c[0]}</h3><div class="num">${c[1]}</div></div>`).join('');
  renderClassBar();
}
// Knoppen met al je klassen: klik op een klas om te zien wie erin zit
function renderClassBar(){
  const none=S.users.filter(u=>u.role==='user'&&!u.classId).length;
  const btn=(id,label,n)=>`<button type="button" class="fbtn classbtn ${S.tab==='classes'&&S.focus===id?'on':''}" data-focusclass="${E(id)}">${label} <span class="cnt">${n}</span></button>`;
  $('classbar').innerHTML=`<span class="cblabel">🎓 Klassen</span>`+S.classes.map(c=>btn(c.id,E(c.name),c.members.length)).join('')+(none?btn('none','Zonder klas',none):'')+(S.classes.length?'':'<span class="sub">Nog geen klassen. Maak er een bij het tabblad Klassen.</span>');
}
function secretDialog(title,intro,rows){
  const o=document.createElement('div');o.className='lvlup';
  o.innerHTML=`<div class="mailp"><h2>${E(title)}</h2><p class="sub">${E(intro)}</p>
    <textarea class="fc mono" rows="${Math.min(14,rows.length+1)}" readonly>${E(rows.map(r=>r.join('\t')).join('\n'))}</textarea>
    <div class="row2"><button class="btn" id="sdCopy" type="button">Kopieer</button><button class="btn ghost" id="sdClose" type="button" style="margin-top:0">Sluit</button></div></div>`;
  document.body.appendChild(o);
  o.querySelector('#sdClose').onclick=()=>o.remove();
  o.addEventListener('click',e=>{if(e.target===o)o.remove()});
  o.querySelector('#sdCopy').onclick=async()=>{const t=o.querySelector('textarea');try{await navigator.clipboard.writeText(t.value)}catch(_){t.select();document.execCommand('copy')}toast('Gekopieerd')};
}
