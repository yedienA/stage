// ===== TIPS =====
const TIPS=[
['Solliciteren','Pas je brief aan per bedrijf. Noem in de eerste zin waarom je juist bij dit bedrijf stage wilt lopen.'],
['Solliciteren','Solliciteer breed. Met 20 sollicitaties heb je meer kans dan met drie, en je leert met elke brief sneller schrijven.'],
['Solliciteren','Zet in je brief welke talen en tools je kent, en wees eerlijk over je niveau. Eerlijk en lerend wint van overdreven.'],
['Solliciteren','Houd je cv op één pagina. Zet je techniek bovenaan en je projecten vóór je bijbaan.'],
['Solliciteren','Laat iemand je brief en cv lezen voordat je ze verstuurt. Een typefout is zo opgelost, maar valt direct op.'],
['Solliciteren','Gebruik een net e-mailadres met je naam erin voor je sollicitaties. Dat oogt serieuzer dan een bijnaam.'],
['Solliciteren','Stuur ook open sollicitaties naar erkende leerbedrijven zonder vacature. Veel stageplekken worden nooit geadverteerd.'],
['Solliciteren','Bel een bedrijf eens in plaats van mailen. Een kort, vriendelijk telefoontje blijft beter hangen dan een mail tussen vijftig anderen.'],
['Portfolio','Zet twee of drie projecten op GitHub met een duidelijke README: wat doet het, welke techniek gebruikt het en hoe start je het.'],
['Portfolio','Ruim je GitHub op. Geef je beste projecten een duidelijke naam en zet halve experimenten op privé.'],
['Portfolio','Een link naar een werkende demo maakt meer indruk dan screenshots. Zet je project online waar dat kan.'],
['Portfolio','Voeg elke week één kleine vaardigheid toe aan je portfolio, zoals een API, een test of een database. Kleine stappen tellen op.'],
['LinkedIn','Zet in je LinkedIn-kop duidelijk wat je zoekt, bijvoorbeeld: {opl} student (mbo 4), op zoek naar stage. Gebruik een nette foto.'],
['Gesprek','Zoek vooraf op wat het bedrijf maakt en gebruik dat in een vraag. Zo laat je zien dat je geïnteresseerd bent.'],
['Gesprek','Bereid drie vragen voor die jij stelt, bijvoorbeeld over begeleiding, de projecten en de werkwijze (scrum, kanban?).'],
['Gesprek','Vertel over een project dat niet lukte en wat je ervan leerde. Bedrijven zoeken stagiairs die kunnen leren.'],
['Gesprek','Denk hardop bij een technische opdracht. Hoe je redeneert vertelt vaak meer dan het goede antwoord.'],
['Gesprek','Test bij een videogesprek je microfoon, camera en licht vooraf. Zit dicht bij je router.'],
['Gesprek','Wees 10 minuten eerder aanwezig, of eerder online. Dan begin je rustig.'],
['Gesprek','Vraag in het gesprek naar de stagevergoeding en reiskosten. Dat is een normale vraag.'],
['Opvolgen','Heb je na een week niets gehoord? Stuur een korte, vriendelijke opvolgmail. Je mailknop schrijft hem voor je.'],
['Opvolgen','Stuur na een gesprek dezelfde dag een korte bedankmail. Dat kost twee minuten en valt op.'],
['Opvolgen','Noteer na elk gesprek drie dingen: wat ging goed, wat kan beter, wat is de volgende stap.'],
['Stagemarkt','Controleer eerst of het bedrijf erkend is voor opleidingscode {crebo}. Dan stop je geen tijd in een brief die niet kan leiden tot stage.'],
['Stagemarkt','Vergroot je zoekstraal. Een stage 25 km verder kan precies de leerzame plek zijn die je zoekt.'],
['Stagemarkt','Lees de stageovereenkomst goed door en laat je school meekijken voordat je tekent.'],
['Netwerken','Vraag je docent of stagebegeleider bij welke bedrijven eerdere studenten stage liepen. Dat zijn al bewezen adressen.'],
['Netwerken','Vraag familie en vrienden of ze iemand in de IT kennen. Een introductie opent deuren die een vacature niet opent.'],
['Netwerken','Ga eens naar een meetup, hackathon of open dag in de IT. Je ontmoet daar echte ontwikkelaars.'],
['Mindset','Afwijzing hoort erbij. Ook superhelden verliezen een gevecht, wat telt is dat je weer opstaat. Noteer wat je ervan leert.'],
['Mindset','Stel een dagdoel, bijvoorbeeld twee sollicitaties per dag. Dan hoef je niet elke dag opnieuw te beslissen.'],
['Mindset','Begin ruim op tijd. Stageplekken zijn soms maanden van tevoren al vergeven.'],
['Spel','Pak elke dag je dagelijkse missies mee. Een kleine sollicitatie per dag houdt je reeks in leven.']
];
let tipI=-1;
function newTip(){
  let i;do{i=Math.floor(Math.random()*TIPS.length)}while(i===tipI&&TIPS.length>1);
  tipI=i;const t=TIPS[i];
  $('tip').innerHTML=`<div class="tiph"><b class="tipt">Missietip</b><span class="badge">${t[0]}</span><button class="sm" type="button" id="tipNext">Nog een tip</button></div><p>${t[1].replace('{crebo}',()=>esc(cfg.crebo)).replace('{opl}',()=>esc(cfg.name))}</p>`;
}
$('tip').addEventListener('click',e=>{if(e.target.id==='tipNext')newTip()});
