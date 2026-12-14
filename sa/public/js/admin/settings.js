// Instellingen: thema's aanpassen, standaardthema en school/privacy-gegevens.
let ST=null;
async function renderSettings(){
  ST=await Acct.api('GET','/api/admin/settings');
  const l=ST.legal;
  $('view').innerHTML=`<section class="panel card" style="margin-bottom:26px"><h2>Thema’s</h2>
    <p class="sub" style="margin-bottom:12px">Pas de kleuren en namen van de thema’s aan, bepaal vanaf welk level leerlingen een thema krijgen, en kies het standaardthema voor iedereen die zelf nog niets koos. Het thema Normaal staat altijd aan.</p>
    <div class="themegrid">${ST.themes.map(t=>`<article class="themecard" data-theme-id="${E(t.id)}" style="--tr:${E(t.red)};--tg:${E(t.gold)}">
      <div class="themeprev"><span class="sw1"></span><span class="sw2"></span><b>${E(t.name)}</b></div>
      <div class="fg"><label>Naam</label><input class="fc" data-f="name" maxlength="20" value="${E(t.name)}"></div>
      <div class="row2"><div class="fg"><label>Hoofdkleur</label><input class="fc colorin" type="color" data-f="red" value="${E(t.red)}"></div><div class="fg"><label>Accentkleur</label><input class="fc colorin" type="color" data-f="gold" value="${E(t.gold)}"></div></div>
      <div class="row2"><div class="fg"><label>Vanaf level</label><input class="fc" type="number" data-f="min" min="1" max="${ST.levels}" value="${t.min}" ${t.id==='default'||t.id==='normal'?'disabled':''}></div>
      <div class="fg"><label>Aan</label><label class="shr"><input type="checkbox" data-f="enabled" ${t.enabled?'checked':''} ${t.id==='default'||t.id==='normal'?'disabled':''}> beschikbaar</label></div></div>
      <label class="shr"><input type="radio" name="defskin" value="${E(t.id)}" ${ST.defaultSkin===t.id?'checked':''} ${t.enabled?'':'disabled'}> Standaardthema</label>
      <div class="acts" style="margin-top:8px"><button class="sm pri" data-thsave="${E(t.id)}">💾 Opslaan</button>${t.custom?`<button class="sm" data-threset="${E(t.id)}">↩ Standaard</button>`:''}</div></article>`).join('')}</div>
    <div class="acts" style="margin-top:14px"><button class="btn" id="saveDefault" type="button" style="width:auto;padding:8px 22px">Standaardthema opslaan</button></div></section>
  <section class="panel card"><h2>School en privacy</h2>
    <p class="sub" style="margin-bottom:12px">Deze gegevens staan op de pagina’s Privacyverklaring en Gebruiksregels. Laat de tekst controleren door de functionaris gegevensbescherming (FG) van je school.</p>
    <form id="legalForm" novalidate class="legalform">
      <div class="fg"><label for="lgSchool">Naam van de school (verwerkingsverantwoordelijke)</label><input class="fc" id="lgSchool" maxlength="120" value="${E(l.school)}"></div>
      <div class="fg"><label for="lgContact">Contact voor privacyvragen (e-mailadres)</label><input class="fc" id="lgContact" maxlength="160" value="${E(l.contact)}" placeholder="privacy@jouwschool.nl"></div>
      <div class="row2"><div class="fg"><label for="lgLogs">Logboek bewaren (dagen)</label><input class="fc" type="number" id="lgLogs" min="7" max="3650" value="${l.retentionLogsDays}"></div>
      <div class="fg"><label for="lgChat">Chatberichten bewaren (dagen)</label><input class="fc" type="number" id="lgChat" min="7" max="3650" value="${l.retentionChatDays}"></div></div>
      <div class="err" id="lgErr" role="alert"></div>
      <div class="acts"><button class="btn" type="submit" style="width:auto;padding:8px 22px">Opslaan</button><button class="sm" type="button" id="renewTerms">🔁 Vraag iedereen opnieuw akkoord (versie ${ST.termsVersion})</button></div>
    </form></section>`;
}
$('view').addEventListener('click',async e=>{
  if(S.tab!=='settings')return;
  const g=a=>e.target.closest('['+a+']');let b;
  try{
    if(b=g('data-thsave')){
      const card=b.closest('[data-theme-id]'),f=k=>card.querySelector('[data-f="'+k+'"]'),body={name:f('name').value,red:f('red').value,gold:f('gold').value};
      if(!f('min').disabled){body.min=f('min').value;body.enabled=f('enabled').checked}
      await Acct.api('PUT','/api/admin/themes/'+b.dataset.thsave,body);toast('Thema opgeslagen');renderSettings();
    }
    else if(b=g('data-threset')){await Acct.api('DELETE','/api/admin/themes/'+b.dataset.threset);toast('Thema teruggezet');renderSettings()}
    else if(e.target.id==='saveDefault'){
      const v=document.querySelector('input[name=defskin]:checked');if(!v)return;
      await Acct.api('PUT','/api/admin/settings',{defaultSkin:v.value});toast('Standaardthema opgeslagen');
    }
    else if(e.target.id==='renewTerms'){
      if(!confirm('Alle gebruikers moeten bij hun volgende bezoek opnieuw akkoord gaan met de gebruiksregels en privacyverklaring. Doorgaan?'))return;
      await Acct.api('PUT','/api/admin/settings',{renewTerms:true});toast('Iedereen moet opnieuw akkoord gaan');renderSettings();
    }
  }catch(x){fail(x)}
});
$('view').addEventListener('submit',async e=>{
  if(e.target.id!=='legalForm')return;e.preventDefault();
  try{
    await Acct.api('PUT','/api/admin/settings',{legal:{school:$('lgSchool').value,contact:$('lgContact').value,retentionLogsDays:$('lgLogs').value,retentionChatDays:$('lgChat').value}});
    toast('Instellingen opgeslagen');
  }catch(x){$('lgErr').textContent=x.message}
});
