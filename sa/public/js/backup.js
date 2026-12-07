// export / import
function download(name,text,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();
}
$('exportJson').onclick=()=>{download('stage-backup.json',JSON.stringify(apps,null,2),'application/json');toast('Back-up gemaakt');Acct.api('POST','/api/log',{action:'export_json'}).catch(()=>{})};
$('exportCsv').onclick=()=>{
  const h=['Bedrijf','Functie','Locatie','Datum','Status','Prioriteit','Contact','Opvolgen','Link','Notities'];
  const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const rows=apps.map(a=>[a.company,a.position,a.location,a.date,(STATUS[a.status]||{}).t,a.priority,a.contact,a.followup,a.link,a.notes].map(q).join(';'));
  download('sollicitaties.csv','\ufeff'+[h.map(q).join(';'),...rows].join('\n'),'text/csv');toast('CSV gemaakt');Acct.api('POST','/api/log',{action:'export_csv'}).catch(()=>{});
};
$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=e=>{
  const f=e.target.files[0]; if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{
    const d=JSON.parse(r.result); if(!Array.isArray(d))throw 0;
    const ids=new Set(apps.map(a=>a.id)); let n=0;
    d.forEach(a=>{if(a&&a.company&&a.position&&!ids.has(a.id)){apps.push({priority:1,date:today(),status:'solicited',...a,id:a.id||Date.now().toString(36)+n});n++}});
    save();renderAll();toast(n+' sollicitaties hersteld');
  }catch(_){toast('Ongeldig back-upbestand')}};
  r.readAsText(f);e.target.value='';
};
