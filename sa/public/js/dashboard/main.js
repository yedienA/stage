// Start de app (moet als laatste geladen worden): eerst inloggen controleren, dan de gegevens ophalen.
(async function boot(){
  let me,site;
  try{site=await Acct.api('GET','/api/me');me=site.user}catch(e){return}
  if(me.mustChange){location.href='login.html';return}
  $('whoami').textContent=me.name||me.username;
  if(me.role==='admin')$('adminLink').hidden=false;
  $('pwBtn').onclick=()=>Acct.pwDialog();
  $('logoutBtn').onclick=()=>Acct.logout();

  let res;
  try{res=await Acct.api('GET','/api/data')}catch(e){toast('Gegevens laden mislukt. Ververs de pagina.');return}
  const d=res.data||{};
  const c=store.cache;
  if(d.apps&&d.apps.length)c.stage_applications=JSON.stringify(d.apps);
  if(d.goal!=null)c.stage_goal=String(d.goal);
  if(d.game)c.stage_game=JSON.stringify(d.game);
  if(d.cfg)c.stage_cfg=JSON.stringify(d.cfg);

  // Oude gegevens van vóór het inlogsysteem (alleen aanbieden bij een nieuw account)
  if(res.fresh){
    try{
      const old=JSON.parse(localStorage.getItem('stage_applications')||'[]');
      if(Array.isArray(old)&&old.length&&confirm('Er staan '+old.length+' sollicitaties van vóór het inlogsysteem in deze browser. Zijn dit jouw gegevens? Kies OK om ze over te nemen in jouw account.')){
        ['stage_applications','stage_goal','stage_game','stage_cfg'].forEach(k=>{const v=localStorage.getItem(k);if(v!=null){c[k]=v;store.dirty=true}});
        ['stage_applications','stage_goal','stage_game','stage_cfg'].forEach(k=>localStorage.removeItem(k));
        store.flush();
      }
    }catch(e){}
  }
  try{
    const [cfgG,st]=await Promise.all([fetch('/js/shared/gameconfig.json').then(r=>r.json()),Acct.api('GET','/api/settings')]);
    initGame(cfgG,st.themes,site.defaultSkin||st.defaultSkin);
  }catch(e){toast('Spelinstellingen laden mislukt. Ververs de pagina.');return}
  loadCfg();applyCfg();load();loadGame();resetForm();renderAll();newTip();
})();
