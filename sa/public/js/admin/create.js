// Nieuwe accounts: één voor één of een hele klas tegelijk.
function renderNew(){
  $('view').innerHTML=`<div class="main">
  <section class="panel card"><h2>Nieuw account</h2>
    <form id="nf" novalidate>
      <div class="fg"><label for="nn">Naam *</label><input class="fc" id="nn" maxlength="80" autocomplete="off"></div>
      <div class="fg"><label for="nu">Gebruikersnaam *</label><input class="fc" id="nu" maxlength="40" autocomplete="off" autocapitalize="none" placeholder="bijv. jan.devries"></div>
      <div class="row2"><div class="fg"><label for="nr">Rol</label><select class="fc" id="nr"><option value="user">Leerling</option><option value="admin">Docent (admin)</option></select></div>
      <div class="fg"><label for="nc">Klas</label><select class="fc" id="nc">${classOptions('','Geen klas')}</select></div></div>
      <div class="fg"><label for="np">Tijdelijk wachtwoord</label><input class="fc" id="np" autocomplete="off" placeholder="leeg = automatisch"></div>
      <div class="err" id="ne" role="alert"></div>
      <button class="btn" type="submit">Account aanmaken</button>
    </form></section>
  <section class="panel card"><h2>Meerdere leerlingen</h2>
    <p class="sub" style="margin-bottom:10px">Eén leerling per regel: <b>Naam; gebruikersnaam</b>. De gebruikersnaam mag je weglaten, dan wordt die automatisch gemaakt (bijv. jan.de.vries). Elke leerling krijgt een eigen tijdelijk wachtwoord.</p>
    <div class="fg"><label for="bc">Zet ze in klas</label><select class="fc" id="bc">${classOptions('','Geen klas')}</select></div>
    <textarea class="fc mono" id="bt" rows="8" placeholder="Jan de Vries&#10;Sara Bakker; sara.b"></textarea>
    <div class="err" id="be" role="alert"></div>
    <button class="btn" id="bb" type="button">Leerlingen aanmaken</button></section></div>`;
  $('nf').addEventListener('submit',async e=>{
    e.preventDefault();$('ne').textContent='';
    try{
      const r=await Acct.api('POST','/api/admin/users',{name:$('nn').value,username:$('nu').value,role:$('nr').value,classId:$('nc').value||null,password:$('np').value});
      secretDialog('Account aangemaakt','Geef deze gegevens aan de gebruiker. Het wachtwoord wordt maar één keer getoond; bij de eerste login kiest de gebruiker een eigen wachtwoord.',[[r.user.name,r.user.username,r.password]]);
      $('nf').reset();
    }catch(x){$('ne').textContent=x.message}
  });
  $('bb').onclick=async()=>{
    $('be').textContent='';
    if(!$('bt').value.trim()){$('be').textContent='Vul minimaal één naam in.';return}
    try{
      const {results}=await Acct.api('POST','/api/admin/users/bulk',{text:$('bt').value,classId:$('bc').value||null});
      const ok=results.filter(r=>r.ok),bad=results.filter(r=>!r.ok);
      secretDialog(ok.length+' account'+(ok.length===1?'':'s')+' aangemaakt','Naam, gebruikersnaam en tijdelijk wachtwoord (maar één keer zichtbaar).'+(bad.length?' Niet gelukt: '+bad.map(b=>b.name+' ('+b.error+')').join('; '):''),ok.map(r=>[r.name,r.username,r.password]));
      $('bt').value=bad.map(b=>b.name+(b.username?'; '+b.username:'')).join('\n');
    }catch(x){$('be').textContent=x.message}
  };
}
