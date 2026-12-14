// Tabs en opstarten van het docentenpaneel (moet als laatste geladen worden).
function setTab(t){
  S.tab=t;S.detailId=null;
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  render();
}
async function render(){
  try{
    if(!['new','logs','settings'].includes(S.tab)||!S.users.length)await loadAll();
    renderSummary();
    if(S.tab==='users')S.detailId?await renderDetail():renderUsers();
    else if(S.tab==='classes')S.detailId?await renderDetail():renderClasses();
    else if(S.tab==='logs'){renderLogs();await searchLogs(true)}
    else if(S.tab==='settings')await renderSettings();
    else renderNew();
  }catch(e){fail(e)}
}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){S.focus=null;setTab(b.dataset.tab)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-focusclass]');if(b){S.focus=b.dataset.focusclass||null;setTab('classes');window.scrollTo(0,0)}});
Acct.wireHeader();
(async()=>{
  try{
    const {user}=await Acct.api('GET','/api/me');
    if(user.mustChange){location.href='login.html';return}
    if(user.role!=='admin'){location.href='index.html';return}
    $('who').textContent='Ingelogd als '+(user.name||user.username);
    const q=new URLSearchParams(location.search);
    if(q.get('user')){
      S.tab='users';S.detailFrom='users';S.detailId=q.get('user');
      document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab==='users'));
      await loadAll();renderSummary();await renderDetail();
    }else if(q.get('class')){S.focus=q.get('class');setTab('classes')}
    else render();
  }catch(e){}
})();
