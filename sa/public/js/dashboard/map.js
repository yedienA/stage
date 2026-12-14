// ===== KAART =====
// Steden (naam, breedtegraad, lengtegraad)
const CITIES=[['Amsterdam',52.37,4.90],['Rotterdam',51.92,4.48],['Den Haag',52.08,4.31],['Utrecht',52.09,5.12],['Eindhoven',51.44,5.47],['Groningen',53.22,6.57],['Arnhem',51.98,5.91],['Nijmegen',51.84,5.85],['Breda',51.59,4.78],['Tilburg',51.56,5.09],['Zwolle',52.51,6.09],['Amersfoort',52.16,5.39],['Almere',52.37,5.22],['Haarlem',52.39,4.64],['Leiden',52.16,4.49],['Delft',52.01,4.36],['Zoetermeer',52.06,4.49],['Enschede',52.22,6.89],['Maastricht',50.85,5.69],['Apeldoorn',52.21,5.97],['Leeuwarden',53.20,5.80],['Den Bosch',51.69,5.30],['Hilversum',52.22,5.18],
['Alkmaar',52.63,4.75],['Den Helder',52.96,4.76],['Zaandam',52.44,4.83],['Hoofddorp',52.30,4.69],['Amstelveen',52.30,4.86],['Gouda',52.01,4.71],['Dordrecht',51.81,4.67],['Middelburg',51.50,3.61],['Vlissingen',51.44,3.57],['Terneuzen',51.34,3.83],['Roosendaal',51.53,4.46],['Helmond',51.48,5.66],['Venlo',51.37,6.17],['Roermond',51.19,5.99],['Sittard',51.00,5.87],['Heerlen',50.89,5.98],['Ede',52.04,5.66],['Lelystad',52.51,5.47],['Deventer',52.25,6.16],['Almelo',52.36,6.66],['Hengelo',52.27,6.79],['Assen',53.00,6.56],['Emmen',52.78,6.90],['Heerenveen',52.96,5.92]];
// Omtrek van Nederland (lengte, breedte), met meren, Waddeneilanden en provincielabels
const OUT=[[4.75,52.96],[4.66,52.80],[4.62,52.65],[4.60,52.50],[4.55,52.42],[4.53,52.30],[4.42,52.20],[4.30,52.10],[4.15,52.00],[3.98,51.95],[3.95,51.86],[3.85,51.80],[3.70,51.70],[3.55,51.72],[3.45,51.60],[3.43,51.53],[3.57,51.44],[3.55,51.40],[3.38,51.37],[3.38,51.30],[3.60,51.28],[3.80,51.22],[4.05,51.25],[4.24,51.37],[4.38,51.42],[4.46,51.47],[4.78,51.44],[5.03,51.49],[5.20,51.40],[5.45,51.32],[5.60,51.22],[5.72,51.17],[5.76,51.05],[5.72,50.93],[5.77,50.80],[5.70,50.76],[5.85,50.75],[6.02,50.75],[6.08,50.85],[6.00,50.93],[5.93,51.05],[6.05,51.17],[6.18,51.37],[6.05,51.55],[5.97,51.70],[6.05,51.83],[6.15,51.88],[6.50,51.85],[6.72,51.97],[6.85,52.05],[6.95,52.22],[7.05,52.25],[7.07,52.40],[7.03,52.55],[7.05,52.64],[7.00,52.80],[7.10,52.88],[7.20,53.00],[7.22,53.20],[7.00,53.32],[6.60,53.40],[6.30,53.45],[6.20,53.41],[5.95,53.40],[5.60,53.33],[5.45,53.25],[5.42,53.18],[5.33,53.07],[5.03,52.93],[4.95,52.97],[4.85,52.98]];
const LAKES=[[[5.04,52.93],[5.33,53.06],[5.36,52.88],[5.70,52.84],[5.60,52.66],[5.43,52.51],[5.28,52.70],[5.10,52.77]],[[5.28,52.70],[5.43,52.51],[5.30,52.36],[5.12,52.34],[5.00,52.40],[5.02,52.55],[5.06,52.65]]];
const ISLANDS=[[[4.74,52.98],[4.88,53.00],[4.93,53.12],[4.86,53.20],[4.76,53.10]],[[4.93,53.25],[5.12,53.28],[5.12,53.34],[4.95,53.31]],[[5.13,53.35],[5.42,53.38],[5.42,53.46],[5.15,53.43]],[[5.58,53.42],[5.85,53.43],[5.86,53.51],[5.60,53.49]],[[6.03,53.46],[6.23,53.47],[6.23,53.54],[6.05,53.52]]];
const PROVS=[['Groningen',6.65,53.2],['Friesland',5.85,53.05],['Drenthe',6.6,52.85],['Overijssel',6.4,52.42],['Flevoland',5.58,52.45],['Gelderland',5.95,52.03],['Utrecht',5.15,52.05],['Noord-Holland',4.8,52.55],['Zuid-Holland',4.45,51.98],['Zeeland',3.85,51.42],['Noord-Brabant',5.1,51.55],['Limburg',5.95,51.12]];
let selCity=null;
const smUrl=city=>'https://stagemarkt.nl/leerbedrijven?organisatie='+encodeURIComponent(cfg.crebo)+(city?'&plaatsPostcode='+encodeURIComponent(city).replace(/%20/g,'+'):'')+'&straal=10&locatieType=Plaats&displayType=1';
const cityOf=l=>{
  l=(l||'').toLowerCase();
  if(/gravenhage/.test(l))return 'Den Haag';if(/hertogenbosch/.test(l))return 'Den Bosch';
  const c=CITIES.find(c=>new RegExp('(^|[^a-zà-ÿ])'+c[0].toLowerCase()+'($|[^a-zà-ÿ])').test(l));
  return c?c[0]:undefined;
};
const mapProj=(lo,la)=>[(lo-3.3)/4*300+25,(53.6-la)/2.9*355+25];
function renderMap(){
  const P=mapProj;
  const path=pts=>'M'+pts.map(p=>P(p[0],p[1]).map(v=>v.toFixed(1)).join(',')).join('L')+'Z';
  const cnt={};apps.forEach(a=>{const c=cityOf(a.location);if(c)cnt[c]=(cnt[c]||0)+1});
  const order=c=>(selCity===c[0]?2:(cnt[c[0]]?1:0));
  const pins=[...CITIES].sort((a,b)=>order(a)-order(b)).map(c=>{const [x,y]=P(c[2],c[1]),n=cnt[c[0]]||0,sel=selCity===c[0],r=n?7+Math.min(n,4):4.5;
    return `<g class="pin ${n?'has':''} ${sel?'sel':''}" data-city="${c[0]}" tabindex="0" role="button" aria-label="${c[0]}, ${n} sollicitaties"><title>${c[0]}${n?' ('+n+')':''}</title>
      <circle class="hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5"/><circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>
      ${n?`<text class="cn" x="${x.toFixed(1)}" y="${(y+3).toFixed(1)}">${n}</text>`:''}
      <text class="lb" x="${(x+r+3).toFixed(1)}" y="${(y+3).toFixed(1)}">${c[0]}</text></g>`}).join('');
  $('mapSvg').innerHTML=`<rect class="sea" x="0" y="0" width="350" height="405"/>
    <text class="seatxt" x="22" y="190" transform="rotate(-90 22 190)">NOORDZEE</text>
    <path class="land" d="${path(OUT)}"/>${ISLANDS.map(i=>`<path class="land isl" d="${path(i)}"/>`).join('')}${LAKES.map(l=>`<path class="lake" d="${path(l)}"/>`).join('')}
    ${PROVS.map(p=>{const [x,y]=P(p[1],p[2]);return `<text class="prov" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${p[0]}</text>`}).join('')}${pins}`;
  const found=Object.keys(cnt).length;
  $('mapStat').textContent=`Je hebt gesolliciteerd in ${found} van de ${CITIES.length} steden. Klik op een stad om stages te zoeken of een sollicitatie toe te voegen.`;
  const ext='target="_blank" rel="noopener noreferrer"', q=encodeURIComponent;
  const opts=CITIES.map(c=>c[0]).sort((a,b)=>a.localeCompare(b)).map(n=>`<option ${selCity===n?'selected':''}>${n}</option>`).join('');
  const picker=`<label for="mapSelect" class="sub">Of kies een stad uit de lijst</label><select class="fc" id="mapSelect"><option value="">Kies een stad…</option>${opts}</select>`;
  if(!selCity){
    const done=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
    $('mapSide').innerHTML=`<h3>Zoek je stage</h3>${picker}
      ${done.length?`<p class="sub" style="margin-top:12px">Steden waar je al hebt gesolliciteerd:</p><div class="chips">${done.map(([c,n])=>`<button type="button" class="fbtn on" data-city="${c}">${c} · ${n}</button>`).join('')}</div>`:'<p class="sub" style="margin-top:12px">Je hebt nog niet gesolliciteerd. Kies een stad om te beginnen.</p>'}
      <div class="btnrow"><a class="btn lnk" href="${esc(smUrl())}" ${ext}>🔎 Open Stagemarkt.nl</a><a class="btn lnk alt" href="https://www.google.com/maps/search/?api=1&query=${q(cfg.term)}" ${ext}>📍 Google Maps: ${esc(cfg.term)}</a><a class="btn lnk alt" href="https://www.google.com/search?q=${q('stage '+cfg.name+' vacatures')}" ${ext}>🌐 Google: stagevacatures ${esc(cfg.name)}</a></div>`;
    return;
  }
  const n=cnt[selCity]||0;
  $('mapSide').innerHTML=`<button type="button" class="sm" data-act="back">← Alle steden</button>
    <h3>${selCity}</h3>${picker}
    <p class="sub" style="margin-top:8px">${n?'Je hebt hier '+n+' sollicitatie'+(n>1?'s':'')+'.':'Je hebt hier nog niet gesolliciteerd.'}</p>
    <div class="btnrow">
      <a class="btn lnk" href="${esc(smUrl(selCity))}" ${ext}>🔎 Zoek stages op Stagemarkt.nl</a>
      <a class="btn lnk alt" href="https://www.google.com/maps/search/?api=1&query=${q(cfg.term+' '+selCity)}" ${ext}>📍 Google Maps: ${esc(cfg.term)} in ${selCity}</a>
      <a class="btn lnk alt" href="https://www.google.com/search?q=${q('stage '+cfg.name+' vacatures '+selCity)}" ${ext}>🌐 Google: stagevacatures in ${selCity}</a>
      <button class="btn ghost" type="button" data-act="add">➕ Sollicitatie in ${selCity} toevoegen</button>
      ${n?'<button class="btn ghost" type="button" data-act="show">📋 Toon mijn sollicitaties hier</button>':''}
    </div>`;
}
$('map').addEventListener('click',e=>{
  const p=e.target.closest('[data-city]');if(p){selCity=p.dataset.city;renderMap();return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='back'){selCity=null;renderMap()}
  if(b.dataset.act==='add'){$('location').value=selCity;$('company').scrollIntoView({behavior:'smooth',block:'center'});$('company').focus()}
  if(b.dataset.act==='show'){$('search').value=selCity;filter='all';renderFilters();renderList();$('list').scrollIntoView({behavior:'smooth'})}
});
$('map').addEventListener('change',e=>{if(e.target.id==='mapSelect'){selCity=e.target.value||null;renderMap()}});
$('map').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset&&e.target.dataset.city){e.preventDefault();selCity=e.target.dataset.city;renderMap();const s=$('mapSvg').querySelector('.pin.sel');if(s)s.focus()}});
