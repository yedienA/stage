// Logboek: zoeken, filteren, meer laden en exporteren.
let logFilter={uid:'',action:'',q:'',from:'',to:''}, logOff=0, logEntries=[], logTotal=0;

function logTable(entries){
  return `<div class="tblwrap"><table class="tbl"><thead><tr><th>Tijd</th><th>Gebruiker</th><th>Actie</th><th>Details</th><th>IP</th></tr></thead><tbody>
  ${entries.map(e=>`<tr><td class="nowrap">${E(Acct.fmtDT(e.ts))}</td><td>${Acct.profileLink(e.uid,e.user||'–')}${e.target?'<br><span class="sub">→ '+Acct.profileLink(e.tid,e.target)+'</span>':''}</td><td><span class="tag ${e.action.includes('fail')||e.action==='user_delete'||e.action==='class_delete'?'bad':''}">${E(ACT[e.action]||e.action)}</span></td><td>${E(e.detail)}</td><td class="sub">${E(e.ip)}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Geen regels gevonden.</td></tr>'}
  </tbody></table></div>`;
}
function logQuery(extra){
  const p=new URLSearchParams();
  ['uid','action','q','from','to'].forEach(k=>{if(logFilter[k])p.set(k,logFilter[k])});
  Object.entries(extra||{}).forEach(([k,v])=>p.set(k,v));
  return p.toString();
}
function renderLogs(){
  const f=logFilter;
  $('view').innerHTML=`<section class="panel card"><h2>Logboek</h2>
    <form id="lf" class="logform" novalidate>
      <div class="fg"><label for="lfu">Gebruiker</label><select class="fc" id="lfu"><option value="">Iedereen</option>${S.users.map(u=>`<option value="${E(u.id)}" ${f.uid===u.id?'selected':''}>${E(u.name)} (${E(u.username)})</option>`).join('')}</select></div>
      <div class="fg"><label for="lfa">Actie</label><select class="fc" id="lfa"><option value="">Alle acties</option>${Object.entries(ACT).map(([k,v])=>`<option value="${k}" ${f.action===k?'selected':''}>${E(v)}</option>`).join('')}</select></div>
      <div class="fg"><label for="lfq">Zoeken</label><input class="fc" id="lfq" value="${E(f.q)}" placeholder="Bedrijf, naam, IP…"></div>
      <div class="fg"><label for="lff">Vanaf</label><input class="fc" type="date" id="lff" value="${E(f.fromD||'')}"></div>
      <div class="fg"><label for="lft">Tot en met</label><input class="fc" type="date" id="lft" value="${E(f.toD||'')}"></div>
      <div class="fg lfbtn"><button class="btn" type="submit">Zoeken</button></div>
    </form>
    <p class="sub" id="logCount" style="margin:10px 0"></p>
    <div id="logTable"></div>
    <div class="btnrow" style="max-width:360px"><button class="btn ghost" id="logMore" type="button" hidden>Meer laden</button><a class="btn lnk alt" id="logCsv" href="#">Exporteer als CSV</a></div>
  </section>`;
  $('lf').addEventListener('submit',e=>{
    e.preventDefault();
    const fd=$('lff').value,td=$('lft').value;
    logFilter={uid:$('lfu').value,action:$('lfa').value,q:$('lfq').value.trim(),fromD:fd,toD:td,
      from:fd?new Date(fd+'T00:00:00').toISOString():'',to:td?new Date(td+'T23:59:59.999').toISOString():''};
    searchLogs(true);
  });
  $('logMore').onclick=()=>searchLogs(false);
}
async function searchLogs(reset){
  try{
    if(reset){logOff=0;logEntries=[]}
    const r=await Acct.api('GET','/api/admin/logs?'+logQuery({limit:100,offset:logOff}));
    logEntries=logEntries.concat(r.entries);logOff=logEntries.length;logTotal=r.total;
    if(!$('logTable'))return;
    $('logTable').innerHTML=logTable(logEntries);
    $('logCount').textContent=logTotal+' regel'+(logTotal===1?'':'s')+' gevonden'+(logEntries.length<logTotal?' (de nieuwste '+logEntries.length+' getoond)':'');
    $('logMore').hidden=logEntries.length>=logTotal;
    $('logCsv').href='/api/admin/logs.csv?'+logQuery();
  }catch(e){fail(e)}
}
