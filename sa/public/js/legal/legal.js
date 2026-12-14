// Vult de gegevens van de school in op de privacy- en gebruiksregelspagina's.
(async()=>{
  try{
    const {legal}=await Acct.api('GET','/api/legal');
    const set=(k,v)=>document.querySelectorAll('[data-legal="'+k+'"]').forEach(el=>{
      if(k==='contact'&&/@/.test(v)){const a=document.createElement('a');a.href='mailto:'+v;a.textContent=v;el.replaceChildren(a)}else if(v)el.textContent=v;
    });
    Object.entries(legal).forEach(([k,v])=>set(k,String(v||'')));
    if(!legal.school||!legal.contact){const n=document.getElementById('notFilled');if(n)n.hidden=false}
  }catch(e){}
})();
