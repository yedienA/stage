const $=id=>document.getElementById(id);
const dest=u=>u.role==='admin'?'admin.html':'index.html';
function showPw(){$('loginCard').hidden=true;$('pwCard').hidden=false;$('pwCur').focus()}
function route(u){if(u.mustChange)showPw();else location.href=dest(u)}

(async()=>{try{route((await Acct.api('GET','/api/me')).user)}catch(e){$('username').focus()}})();

$('loginForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const err=$('loginErr'),btn=$('loginBtn');err.textContent='';
  const username=$('username').value.trim(),password=$('password').value;
  if(!username||!password){err.textContent='Vul je gebruikersnaam en wachtwoord in.';return}
  btn.disabled=true;
  try{route((await Acct.api('POST','/api/login',{username,password})).user);$('pwCur').value=password}
  catch(x){err.textContent=x.message;$('password').value='';$('password').focus()}
  btn.disabled=false;
});

$('pwForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const err=$('pwErr');err.textContent='';
  const cur=$('pwCur').value,n1=$('pwNew').value,n2=$('pwNew2').value;
  if(n1!==n2){err.textContent='De twee nieuwe wachtwoorden zijn niet gelijk.';return}
  try{
    await Acct.api('POST','/api/password',{current:cur,next:n1});
    const {user}=await Acct.api('GET','/api/me');location.href=dest(user);
  }catch(x){err.textContent=x.message}
});
