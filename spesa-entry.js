// The planner keeps its ordinary Today landing. Only an explicit return link
// from the independent list opens Spesa dieta once the account is ready.
function requestedTab(){
  if(location.hash!=='#spesa-dieta')return;
  const app=document.getElementById('appView'),nav=document.querySelector('[data-tab="shopping"]');
  if(!app||app.classList.contains('hidden')||!nav?.onclick)return;
  nav.click();history.replaceState(null,'',location.pathname+location.search);
}
const appView=document.getElementById('appView');
if(appView)new MutationObserver(requestedTab).observe(appView,{attributes:true,attributeFilter:['class']});
window.addEventListener('hashchange',requestedTab);requestedTab();
// Clear permission to reopen the on-device copy when the normal app signs out.
(async()=>{try{
  const [{getApps},{getAuth,onAuthStateChanged}]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js')]);
  const app=getApps()[0];if(!app)return;
  onAuthStateChanged(getAuth(app),u=>{try{const key='pc-free-v1:session',s=JSON.parse(localStorage.getItem(key));if(s&&(!u||s.uid!==u.uid))localStorage.removeItem(key)}catch{}});
}catch{/* An unavailable cloud must not remove access to a prepared offline list. */}})();
