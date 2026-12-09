// thema
function setTheme(t){document.documentElement.dataset.theme=t;store.set(THEME,t)}
$('themeBtn').onclick=()=>setTheme(document.documentElement.dataset.theme==='light'?'dark':'light');
setTheme(store.get(THEME)||'dark');
