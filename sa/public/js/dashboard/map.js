// ===== KAART =====
const CITIES=[['Amsterdam',52.37,4.90],['Rotterdam',51.92,4.48],['Den Haag',52.08,4.31],['Utrecht',52.09,5.12],['Eindhoven',51.44,5.47],['Groningen',53.22,6.57],['Arnhem',51.98,5.91],['Nijmegen',51.84,5.85],['Breda',51.59,4.78],['Tilburg',51.56,5.09],['Zwolle',52.51,6.09],['Amersfoort',52.16,5.39],['Almere',52.37,5.22],['Haarlem',52.39,4.64],['Leiden',52.16,4.49],['Delft',52.01,4.36],['Zoetermeer',52.06,4.49],['Enschede',52.22,6.89],['Maastricht',50.85,5.69],['Apeldoorn',52.21,5.97],['Leeuwarden',53.20,5.80],['Den Bosch',51.69,5.30],['Hilversum',52.22,5.18]];
const OUT=[[4.70,52.95],[5.05,53.05],[5.42,53.18],[6.2,53.4],[6.95,53.33],[7.2,53.25],[7.2,53.0],[7.05,52.64],[7.05,52.4],[7.08,52.22],[6.75,52.05],[6.7,51.9],[6.2,51.85],[6.1,51.6],[6.2,51.35],[5.95,51.0],[5.9,50.76],[5.7,50.75],[5.7,51.2],[5.45,51.3],[4.75,51.45],[4.25,51.38],[3.9,51.25],[3.4,51.38],[3.55,51.45],[3.7,51.65],[4.1,51.98],[4.25,52.1],[4.5,52.37],[4.55,52.46],[4.6,52.62]];
const LAKE=[[5.05,52.97],[5.45,52.85],[5.6,52.6],[5.35,52.5],[5.2,52.7]];
let selCity=null;
const smUrl=city=>'https://stagemarkt.nl/leerbedrijven?organisatie='+encodeURIComponent(cfg.crebo)+(city?'&plaatsPostcode='+encodeURIComponent(city).replace(/%20/g,'+'):'')+'&straal=10&locatieType=Plaats&displayType=1';
const cityOf=l=>{l=(l||'').toLowerCase();if(/gravenhage|hertogenbosch/.test(l))return /gravenhage/.test(l)?'Den Haag':'Den Bosch';const c=CITIES.find(c=>l.includes(c[0].toLowerCase()));return c?c[0]:undefined};
function renderMap(){
  const P=(lo,la)=>[(lo-3.3)/4*300+25,(53.6-la)/2.9*355+25];
  const path=pts=>'M'+pts.map(p=>P(p[0],p[1]).map(v=>v.toFixed(1)).join(',')).join('L')+'Z';
  const cnt={};apps.forEach(a=>{const c=cityOf(a.location);if(c)cnt[c]=(cnt[c]||0)+1});
  const pins=CITIES.map(c=>{const [x,y]=P(c[2],c[1]),n=cnt[c[0]]||0,sel=selCity===c[0];
    return `<g class="pin ${n?'has':''} ${sel?'sel':''}" data-city="${c[0]}" tabindex="0" role="button" aria-label="${c[0]}, ${n} sollicitaties"><title>${c[0]}${n?' ('+n+')':''}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${n?5+Math.min(n,4):4.5}"/>${n||sel?`<text x="${(x+9).toFixed(1)}" y="${(y+3).toFixed(1)}">${c[0]}${n?' '+n:''}</text>`:''}</g>`}).join('');
  $('mapSvg').innerHTML=`<path class="land" d="${path(OUT)}"/><path class="lake" d="${path(LAKE)}"/>${pins}`;
  const found=Object.keys(cnt).length;
  $('mapStat').textContent=`Ontdekt: ${found} van ${CITIES.length} steden. Rood = hier heb je gesolliciteerd, grijs = nog onontdekt.`;
  const ext='target="_blank" rel="noopener noreferrer"';
  if(!selCity){$('mapSide').innerHTML=`<p class="sub">Klik op een stad op de kaart om stages te zoeken of een sollicitatie toe te voegen.</p><div class="btnrow"><a class="btn lnk" href="${esc(smUrl())}" ${ext}>Open Stagemarkt.nl</a><a class="btn lnk alt" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cfg.term)}" ${ext}>Google Maps: ${esc(cfg.term)}</a><a class="btn lnk alt" href="https://www.google.com/search?q=${encodeURIComponent('stage '+cfg.name+' vacatures')}" ${ext}>Google: stagevacatures ${esc(cfg.name)}</a></div>`;return}
  const n=cnt[selCity]||0, q=encodeURIComponent;
  $('mapSide').innerHTML=`<h3>${selCity}</h3>
    <p class="sub">${n?'Je hebt hier '+n+' sollicitatie'+(n>1?'s':'')+'.':'Je hebt hier nog niet gesolliciteerd.'}</p>
    <div class="btnrow">
      <a class="btn lnk" href="${esc(smUrl(selCity))}" ${ext}>Zoek stages op Stagemarkt.nl</a>
      <a class="btn lnk alt" href="https://www.google.com/maps/search/?api=1&query=${q(cfg.term+' '+selCity)}" ${ext}>Google Maps: ${esc(cfg.term)} in ${selCity}</a>
      <a class="btn lnk alt" href="https://www.google.com/search?q=${q('stage '+cfg.name+' vacatures '+selCity)}" ${ext}>Google: stagevacatures ${esc(cfg.name)} in ${selCity}</a>
      <button class="btn ghost" type="button" data-act="add">Sollicitatie in ${selCity} toevoegen</button>
      ${n?'<button class="btn ghost" type="button" data-act="show">Toon mijn sollicitaties hier</button>':''}
    </div>`;
}
$('map').addEventListener('click',e=>{
  const p=e.target.closest('[data-city]');if(p){selCity=p.dataset.city;renderMap();return}
  const b=e.target.closest('[data-act]');if(!b)return;
  if(b.dataset.act==='add'){$('location').value=selCity;$('company').scrollIntoView({behavior:'smooth',block:'center'});$('company').focus()}
  if(b.dataset.act==='show'){$('search').value=selCity;filter='all';renderFilters();renderList();$('list').scrollIntoView({behavior:'smooth'})}
});
$('map').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset&&e.target.dataset.city){selCity=e.target.dataset.city;renderMap();const s=$('mapSvg').querySelector('.pin.sel');if(s)s.focus()}});
