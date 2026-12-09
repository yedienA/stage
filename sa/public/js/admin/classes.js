// Klassen maken en leerlingen in een klas zetten.
function renderClasses(){
  const free=S.users.filter(u=>u.role==='user');
  const f=S.focus;
  const shown=f&&f!=='none'?S.classes.filter(c=>c.id===f):(f==='none'?[]:S.classes);
  const unassigned=free.filter(u=>!u.classId);
  const memberRow=(m,cl)=>`<tr class="${m.disabled?'dim':''}"><td><b>${Acct.profileLink(m.id,m.name)}</b><br><span class="sub">${E(m.username)}</span></td><td>${m.apps}</td><td>${m.solicited}</td><td>${m.interview}</td><td>${m.offer}</td><td>${m.rejected}</td><td>${E(Acct.ago(m.lastActivity))}</td>
        <td class="acts"><button class="sm pri" data-view="${E(m.id)}">📋 Gegevens</button><a class="sm" href="profile.html?id=${E(m.id)}">👤 Profiel</a>${cl?`<button class="sm" data-rmember="${E(cl.id)}|${E(m.id)}">↩ Uit klas</button>`:`<select class="fc mini" data-setclass="${E(m.id)}" aria-label="Klas van ${E(m.name)}">${classOptions('','Kies klas…')}</select>`}</td></tr>`;
  const head='<thead><tr><th>Leerling</th><th>Soll.</th><th>Wachten</th><th>Gesprek</th><th>Aanbod</th><th>Afgewezen</th><th>Laatst actief</th><th>Acties</th></tr></thead>';
  $('view').innerHTML=`<section class="panel card" style="margin-bottom:26px"><h2>Nieuwe klas</h2>
      <form id="clForm" class="tools" novalidate><input class="fc" id="clName" maxlength="60" placeholder="Bijv. SD4A of Software Developer jaar 3" aria-label="Naam van de klas"><button class="btn" type="submit" style="width:auto;padding:9px 22px">Klas maken</button></form>
      <div class="err" id="clErr" role="alert"></div></section>
    ${f?'<div class="acts" style="margin-bottom:16px"><button class="sm" data-focusclass="">← Alle klassen tonen</button></div>':''}
    ${f==='none'?`<section class="panel card" style="margin-bottom:26px"><h2>Zonder klas <small class="sub">${unassigned.length} leerling${unassigned.length===1?'':'en'}</small></h2><div class="tblwrap"><table class="tbl">${head}<tbody>${unassigned.map(m=>memberRow(m,null)).join('')||'<tr><td colspan="8" class="empty">Iedereen zit in een klas.</td></tr>'}</tbody></table></div></section>`:''}
    ${shown.map(cl=>{
      const others=free.filter(u=>u.classId!==cl.id);
      return `<section class="panel card" style="margin-bottom:26px" data-class="${E(cl.id)}"><h2>🎓 ${E(cl.name)} <small class="sub">${cl.members.length} leerling${cl.members.length===1?'':'en'}</small></h2>
      <div class="acts" style="margin-bottom:12px"><button class="sm" data-rename="${E(cl.id)}">✏ Hernoem</button><button class="sm del" data-delclass="${E(cl.id)}">🗑 Klas verwijderen</button></div>
      <div class="tblwrap"><table class="tbl">${head}<tbody>
      ${cl.members.map(m=>memberRow(m,cl)).join('')||'<tr><td colspan="8" class="empty">Nog geen leerlingen in deze klas.</td></tr>'}
      </tbody></table></div>
      <details class="addbox"><summary>➕ Leerlingen toevoegen aan ${E(cl.name)}</summary>
        ${others.length?`<div class="sharelist">${others.map(u=>`<label class="shr"><input type="checkbox" value="${E(u.id)}"> <span>${E(u.name)} <small class="sub">${u.className?'nu in '+E(u.className):'zonder klas'}</small></span></label>`).join('')}</div><button class="btn" type="button" data-addmembers="${E(cl.id)}" style="width:auto;padding:8px 20px;margin-top:10px">Toevoegen</button>`:'<p class="sub">Alle leerlingen zitten al in deze klas.</p>'}
      </details></section>`}).join('')||(f==='none'?'':'<p class="empty">Nog geen klassen. Maak hierboven je eerste klas.</p>')}`;
}
$('view').addEventListener('submit',async e=>{
  if(e.target.id!=='clForm')return;e.preventDefault();
  try{await Acct.api('POST','/api/admin/classes',{name:$('clName').value});toast('Klas gemaakt');await render()}catch(x){$('clErr').textContent=x.message}
});
$('view').addEventListener('click',async e=>{
  if(S.tab!=='classes')return;
  const g=a=>e.target.closest('['+a+']');let b;
  try{
    if(b=g('data-rename')){
      const cl=S.classes.find(c=>c.id===b.dataset.rename),n=prompt('Nieuwe naam voor de klas:',cl.name);
      if(n&&n.trim()){await Acct.api('PATCH','/api/admin/classes/'+cl.id,{name:n});toast('Klas hernoemd');await render()}
    }
    else if(b=g('data-delclass')){
      const cl=S.classes.find(c=>c.id===b.dataset.delclass);
      if(!confirm('Klas '+cl.name+' verwijderen? De leerlingen blijven bestaan, maar zitten dan in geen klas.'))return;
      await Acct.api('DELETE','/api/admin/classes/'+cl.id);toast('Klas verwijderd');await render();
    }
    else if(b=g('data-rmember')){const [c,u]=b.dataset.rmember.split('|');await Acct.api('DELETE','/api/admin/classes/'+c+'/members/'+u);toast('Uit klas gehaald');await render()}
    else if(b=g('data-addmembers')){
      const ids=[...b.closest('details').querySelectorAll('input:checked')].map(i=>i.value);
      if(!ids.length)return toast('Vink eerst leerlingen aan');
      await Acct.api('POST','/api/admin/classes/'+b.dataset.addmembers+'/members',{userIds:ids});toast(ids.length+' leerling(en) toegevoegd');await render();
    }
  }catch(x){fail(x)}
});
