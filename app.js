import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { initializeAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, indexedDBLocalPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore, runTransaction, doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, collection, getDocs, onSnapshot, query, where, writeBatch } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
const $=id=>document.getElementById(id), C=window.PIANOCASA_CONFIG||{};
const badConfig=!C.firebase||String(C.firebase.apiKey||'').startsWith('INCOLLA_');
let app,auth,db,user,userDoc,householdId,member,householdDoc={},profiles={},days=[],extras=[],checks={},storeMappings={},portionChecks={},currentProfileId,currentDate=isoToday(),listeners=[],hideDone=false,siriSyncTimer=null;
let dietDraft=null,dietBase=null,dietPid=null,dietDirty=false,shopAdjustments={};
let extraTargetRange=null,extraStoreContext="general",extraDepartmentManual=false;
let todayLanding=true,localPlanningPeriodId=null;
let lastPlanningPeriodId=null,periodFormDirty=false,periodWritePending=false;
let expandedCats=new Set(),scrollAfterRender=null;
let menuOverlayDate=new URLSearchParams(location.search).get('menu')||null;
let shopRangeMode='all',shopCustomStart='',shopCustomEnd='',alphaPeek=null,shoppingModeOpen=false,alphaResultLetter=null,alphaReturnScroll=0;
const TOSANO_STORE_ID='iper-tosano-pradamano';

if(badConfig){
  $('setupView').classList.remove('hidden')
}else{
  app=initializeApp(C.firebase);
  auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});
  db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
  initPersistentAuth();
}

async function initPersistentAuth(){
  show('authLoadingView');
  try{
    // Se il browser lo supporta, chiediamo che i dati locali non vengano
    // eliminati automaticamente in condizioni normali.
    if(navigator.storage?.persist) navigator.storage.persist().catch(()=>{});
  }catch(e){}
  onAuthStateChanged(auth,handleAuth,err=>{
    console.error(err);
    $('authMsg').textContent='Errore nel ripristino della sessione.';
    show('authView');
  });
}
function isoToday(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
try{const lastEmail=localStorage.getItem('pianocasa_last_email');if(lastEmail&&$('email'))$('email').value=lastEmail}catch(e){}
function parseISO(s){const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)}
function addDays(s,n){const d=parseISO(s);d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function fmt(s,short=false){if(!s)return'';return new Intl.DateTimeFormat('it-IT',short?{weekday:'short',day:'2-digit',month:'2-digit'}:{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(parseISO(s))}
function datesBetween(a,b){let r=[];if(!a||!b||a>b)return r;for(let d=a;d<=b&&r.length<400;d=addDays(d,1))r.push(d);return r}
function idSafe(s){return btoa(unescape(encodeURIComponent(s))).replaceAll('/','_').replaceAll('+','-').replaceAll('=','')}
function allCats(p){return p.meals.flatMap(m=>m.categories)}
function mealForCat(p,catId){return p.meals.find(m=>m.categories.some(c=>c.id===catId))}
function isFreeMeal(date,meal){
  if(meal.freeWeekend===false)return false;
  const dow=parseISO(date).getDay();
  return (dow===6&&meal.id==='dinner')||(dow===0&&meal.id==='lunch');
}
function hasFreeMeal(p,date){return p.meals.some(m=>isFreeMeal(date,m))}
function activeCats(p,date){return p.meals.filter(m=>!isFreeMeal(date,m)).flatMap(m=>m.categories)}
function normalizeProfile(raw){
  const p=structuredClone(raw);
  for(const meal of p.meals||[])for(const c of meal.categories||[])for(const it of c.items||[]){
    if(it.id==='melagrana'||String(it.name||'').toLowerCase()==='melagrana'){
      it.tags=(it.tags||[]).filter(t=>t!=='rich_cheese');
    }
  }
  return p;
}
function itemMap(p){const m={};for(const meal of p.meals)for(const c of meal.categories)for(const it of c.items)m[it.id]=it;return m}
function dayDoc(pid,date){return days.find(x=>x.profileId===pid&&x.date===date)||{profileId:pid,date,selections:{},consumed:{}}}
function selectedItem(p,d,c){const id=d.selections?.[c.id];if(!id)return null;const once=d.oneOffs?.[c.id];return once?.id===id?once:c.items.find(x=>x.id===id)||null}
function totalKcal(p,d){let t=0;for(const c of activeCats(p,d.date)){const i=selectedItem(p,d,c);if(i)t+=i.kcal}return t}
function complete(p,d){return activeCats(p,d.date).every(c=>selectedItem(p,d,c))}
function show(id){['authLoadingView','authView','onboardView','appView'].forEach(x=>$(x)?.classList.toggle('hidden',x!==id));$('signoutBtn').classList.toggle('hidden',id!=='appView')}
$('loginBtn')?.addEventListener('click',async()=>{try{const email=$('email').value.trim();await signInWithEmailAndPassword(auth,email,$('password').value);localStorage.setItem('pianocasa_last_email',email);$('authMsg').textContent=''}catch(e){$('authMsg').textContent=e.message}})
$('registerBtn')?.addEventListener('click',async()=>{try{await createUserWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('authMsg').textContent=''}catch(e){$('authMsg').textContent=e.message}})
$('signoutBtn').onclick=()=>{if(PCOffline.pending().length&&!confirm('Ci sono modifiche locali da sincronizzare. Uscire senza cancellarle?'))return;localStorage.removeItem('pc19_snapshot');signOut(auth).then(()=>location.reload())};
async function handleAuth(u){clearListeners();user=u;if(!u){show('authView');return}try{const snap=await getDoc(doc(db,'users',u.uid));if(!snap.exists()){show('onboardView');renderOnboard()}else{userDoc=snap.data();householdId=userDoc.householdId;currentProfileId=userDoc.profileId;await startApp()}}catch(e){show('authView');$('authMsg').textContent='Accesso cloud non disponibile. Usa Apri spesa offline se hai già preparato la lista. '+e.message}}
function clearListeners(){listeners.forEach(f=>f());listeners=[]}
function renderOnboard(){show('onboardView');$('onboardBody').innerHTML=`<p>Scegli solo la prima volta.</p><div class="actions"><button id="createHome" class="primary">Sono Vincenzo · crea famiglia</button></div><hr><label>Codice invito<input id="inviteCode" maxlength="14" placeholder="codice da Vincenzo"></label><button id="joinHome" class="primary" style="margin-top:8px">Sono Anna · entra</button><div id="onMsg" class="msg"></div>`;$('createHome').onclick=createHousehold;$('joinHome').onclick=joinHousehold}
async function createHousehold(){try{const hid=crypto.randomUUID();const b=writeBatch(db);b.set(doc(db,'households',hid),{createdAt:Date.now(),label:'Casa'});b.set(doc(db,'households',hid,'members',user.uid),{uid:user.uid,email:user.email,profileId:'vincenzo',displayName:'Vincenzo',notifyAt:'07:30',includePartnerMenu:false,owner:true});b.set(doc(db,'users',user.uid),{householdId:hid,profileId:'vincenzo',email:user.email});await b.commit();location.reload()}catch(e){$('onMsg').textContent=e.message}}
async function joinHousehold(){try{const code=$('inviteCode').value.trim().toUpperCase();const invRef=doc(db,'invites',code),s=await getDoc(invRef);if(!s.exists())throw new Error('Codice non trovato.');const inv=s.data();if(inv.claimedBy)throw new Error('Codice già usato.');await updateDoc(invRef,{claimedBy:user.uid,claimedAt:Date.now()});const b=writeBatch(db);b.set(doc(db,'households',inv.householdId,'members',user.uid),{uid:user.uid,email:user.email,profileId:inv.profileId,displayName:inv.displayName,notifyAt:'07:30',includePartnerMenu:true,owner:false,inviteCode:code});b.set(doc(db,'users',user.uid),{householdId:inv.householdId,profileId:inv.profileId,email:user.email});await b.commit();location.reload()}catch(e){$('onMsg').textContent=e.message}}
async function startApp(){
  show('appView');
  const ms=await getDoc(doc(db,'households',householdId,'members',user.uid));
  member=ms.data();currentProfileId=currentProfileId||member.profileId;
  listeners.push(onSnapshot(doc(db,'households',householdId),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('household');householdDoc=s.data()||{};applyPlanningPeriod();renderAll();renderSiriSettings();scheduleSiriSync()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'profiles'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('profiles');profiles={};s.forEach(x=>profiles[x.id]=normalizeProfile(x.data()));renderAll();scheduleSiriSync()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'days'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('days');days=s.docs.map(x=>({id:x.id,...x.data()}));renderAll();scheduleSiriSync()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'extras'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('extras');extras=s.docs.map(x=>({id:x.id,...x.data()}));for(const q of PCOffline.pending().filter(q=>q.hid===householdId&&q.uid===user.uid&&q.kind==='extras')){extras=extras.filter(x=>x.id!==q.id).concat({id:q.id,...q.data})}renderShopping();renderPortions()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'checks'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('checks');checks={};s.forEach(x=>checks[x.id]=x.data());for(const q of PCOffline.pending().filter(q=>q.hid===householdId&&q.kind==='checks'))checks[q.id]=q.data;renderShopping();renderPortions()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'storeMappings'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('storeMappings');storeMappings={};s.forEach(x=>storeMappings[x.id]=x.data());for(const q of PCOffline.pending().filter(q=>q.hid===householdId&&q.kind==='storeMappings'))storeMappings[q.id]=q.data;renderShopping()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'portionChecks'),s=>{portionChecks={};s.forEach(x=>portionChecks[x.id]=x.data());renderPortions()}));
  listeners.push(onSnapshot(collection(db,'households',householdId,'shopAdjustments'),s=>{if(!s.metadata?.fromCache)snapshotLoaded.add('shopAdjustments');shopAdjustments={};s.forEach(x=>shopAdjustments[x.id]=x.data());for(const q of PCOffline.pending().filter(q=>q.hid===householdId&&q.kind==='shopAdjustments'))shopAdjustments[q.id]=q.data;renderShopping()}));
  renderMember().catch(()=>{});setupAlphaIndex();syncShopPeriodControls();startSavings();flushOffline();
}
function renderAll(){applyPlanningPeriod();renderPlanningPeriod();if(!profiles[currentProfileId]&&profiles[member?.profileId])currentProfileId=member.profileId;renderProfileSelect();renderToday();renderShopping();renderPortions();renderHistory();renderRules();if(!dietDirty&&!document.querySelector('dialog.editorDialog[open]')){dietDraft=null;renderDietEditor();}if(menuOverlayDate)renderMenuOverlay(menuOverlayDate)}
function tab(id){
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.id===id));
  document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));
  if(id==='diet'){if(!dietDirty)dietDraft=null;renderDietEditor();}
  if(id==='shopping')renderShopping();
  if(id==='savings')window.PCSavings?.render();
  if(id==='portions')renderPortions();
  if(id==='history')renderHistory();
  renderAlphaIndex();
}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
function renderProfileSelect(){const s=$('profileSelect');if(!s)return;s.innerHTML='';Object.values(profiles).forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.displayName;o.selected=p.id===currentProfileId;s.appendChild(o)});s.onchange=()=>{currentProfileId=s.value;const p=profiles[currentProfileId];renderAll()}}
async function saveDay(pid,date,d){const p=profiles[pid];d=structuredClone(d);d.profileId=pid;d.date=date;d.oneOffs||={};d.summary=buildSummary(p,d);d.kcal=totalKcal(p,d);d.updatedAt=Date.now();await setDoc(doc(db,'households',householdId,'days',`${pid}_${date}`),d,{mergeFields:Object.keys(d)});const index=days.findIndex(x=>x.profileId===pid&&x.date===date);if(index<0)days.push(d);else days[index]=d;renderAll();scheduleSiriSync()}
function buildSummary(p,d){const out={};for(const meal of p.meals){if(isFreeMeal(d.date,meal)){out[meal.id]='Pasto libero';continue}let arr=[];for(const c of meal.categories){const it=selectedItem(p,d,c);if(it)arr.push(`${it.name}${foodAmount(it)?' — '+foodAmount(it):''}`)}out[meal.id]=arr.join(' + ')}return out}
function mealTotal(p,d,m){if(isFreeMeal(d.date,m))return 0;let t=0;for(const c of m.categories){const i=selectedItem(p,d,c);if(i)t+=i.kcal}return t}
function missingCategories(p,d){const out=[];for(const meal of p.meals){if(isFreeMeal(d.date,meal))continue;for(const c of meal.categories)if(!selectedItem(p,d,c))out.push({meal,c})}return out}
function categoryMeta(c){
  const s=(c.label||'').toLowerCase();
  if(s.includes('frutta secca')||s.includes('semi')||s.includes('cioccolato'))return{kind:'fat',icon:'🥜'};
  if(s.includes('protein'))return{kind:'protein',icon:'🍗'};
  if(s.includes('verd'))return{kind:'veg',icon:'🥬'};
  if(s.includes('condim')||s.includes('olio'))return{kind:'condiment',icon:'🫒'};
  if(s.includes('cereal')||s.includes('carbo')||s.includes('legum')||s.includes('pane'))return{kind:'carb',icon:'🌾'};
  if(s.includes('frutta'))return{kind:'fruit',icon:'🍎'};
  return{kind:'other',icon:'•'};
}
function nextMissingCategory(p,d,currentCatId){
  const cats=activeCats(p,d.date),start=Math.max(0,cats.findIndex(x=>x.id===currentCatId));
  for(let i=start+1;i<cats.length;i++)if(!selectedItem(p,d,cats[i]))return cats[i];
  for(let i=0;i<=start;i++)if(!selectedItem(p,d,cats[i]))return cats[i];
  return null;
}
function setCurrentDate(date){
  const period=planningPeriods().find(p=>date>=p.from&&date<=p.to);
  if(!period)return;
  todayLanding=false;localPlanningPeriodId=period.id;
  applyPlanningPeriod();currentDate=date;expandedCats.clear();scrollAfterRender=null;renderAll();
}
function availableMenuDates(){return [...new Set(planningPeriods().flatMap(p=>datesBetween(p.from,p.to)))].sort()}
function adjacentMenuDate(direction){const dates=availableMenuDates();return direction>0?dates.find(d=>d>currentDate):dates.filter(d=>d<currentDate).at(-1)}
function moveMenuDay(direction){const date=adjacentMenuDate(direction);if(date)setCurrentDate(date)}
function updateDayArrows(){
  $('prevDay').disabled=!adjacentMenuDate(-1);$('nextDay').disabled=!adjacentMenuDate(1);
  $('prevDay').setAttribute('aria-label','Giorno precedente nei periodi salvati');$('nextDay').setAttribute('aria-label','Giorno successivo nei periodi salvati');
}

function scrollToCategory(id){
  if(!id)return;
  requestAnimationFrame(()=>setTimeout(()=>{
    const el=document.getElementById('choice_'+id);if(!el)return;
    const head=document.querySelector('header');
    const offset=(head?.getBoundingClientRect().height||64)+10;
    const top=window.scrollY+el.getBoundingClientRect().top-offset;
    window.scrollTo({top:Math.max(0,top),behavior:'smooth'});
  },120));
}
function missingTextByMeal(p,d){
  return p.meals.map(m=>{
    if(isFreeMeal(d.date,m))return '';
    const miss=m.categories.filter(c=>!selectedItem(p,d,c));
    return miss.length?`<b>${m.label}</b>: ${miss.map(c=>c.label).join(', ')}`:'';
  }).filter(Boolean).join('<br>');
}
function partnerProfileFor(p){return Object.values(profiles).find(x=>x.id!==p.id)||null}
function equivalentMeal(p,meal){return p.meals.find(m=>m.id===meal.id)||p.meals.find(m=>normalizeName(m.label)===normalizeName(meal.label))||null}
function equivalentCategory(meal,c){
  let pc=meal.categories.find(x=>x.id===c.id)||meal.categories.find(x=>normalizeName(x.label)===normalizeName(c.label));
  if(pc)return pc;
  const kind=categoryMeta(c).kind,cands=meal.categories.filter(x=>categoryMeta(x).kind===kind);
  return kind!=='other'&&cands.length===1?cands[0]:null
}
function partnerChoiceFor(p,meal,c,date){
  const partner=partnerProfileFor(p);if(!partner)return null;
  const pm=equivalentMeal(partner,meal);if(!pm)return{partner,item:null,common:false};
  const pc=equivalentCategory(pm,c);if(!pc)return{partner,item:null,common:false};
  const pd=dayDoc(partner.id,date),item=selectedItem(partner,pd,pc);if(!item)return{partner,item:null,common:false};
  const match=c.items.find(it=>normalizeName(it.name)===normalizeName(item.name));
  return{partner,item,common:!!match,matchId:match?.id||null}
}
function renderToday(){
  const p=profiles[currentProfileId];if(!p)return;
  if(todayLanding&&(currentDate<planBounds().from||currentDate>planBounds().to)){
    $('todayTitle').textContent=fmt(currentDate);$('profileLabel').textContent=p.displayName;
    $('todayDateSelect').innerHTML=`<option>${safeText(fmt(currentDate,true))}</option>`;
    updateDayArrows();$('kcalTotal').textContent='—';$('kcalState').textContent='Nessun periodo per oggi';$('kcalBar').style.width='0%';
    $('completionBanner').textContent='Oggi non rientra in un periodo salvato. Crea un periodo che includa oggi oppure scegli un periodo dall’elenco per consultarlo.';
    $('freqInfo').textContent='';$('usagePeriodHint').textContent='';$('meals').replaceChildren();return;
  }
  const usage=foodUsageUntil(currentDate),bounds=planBounds();updateDayArrows();
  $('usagePeriodHint').textContent=`Conteggi: scelte dal ${fmt(bounds.from,true)} al ${fmt(currentDate,true)}, giorno incluso. Non indicano le scorte in casa.`;
  const d=dayDoc(p.id,currentDate),missing=missingCategories(p,d),total=totalKcal(p,d);
  $('todayDateSelect').innerHTML=datesBetween(bounds.from,bounds.to).map(date=>`<option value="${date}" ${date===currentDate?'selected':''}>${safeText(fmt(date,true))}</option>`).join('');
  $('todayTitle').textContent=fmt(currentDate);$('profileLabel').textContent=p.displayName;
  $('kcalTotal').textContent=total;$('kcalBar').style.width=Math.min(100,total/p.targetKcal*100)+'%';
  const ks=$('kcalState');ks.className='pill';
  if(missing.length){ks.textContent=`mancano ${missing.length}`;ks.classList.add('warn')}
  else if(hasFreeMeal(p,currentDate)){ks.textContent='pasto libero';ks.classList.add('good')}
  else if(total>=p.kcalLow&&total<=p.kcalHigh){ks.textContent='centrato';ks.classList.add('good')}
  else{ks.textContent=total>p.kcalHigh?'alto':'basso';ks.classList.add('warn')}

  const banner=$('completionBanner');
  if(missing.length){
    banner.className='completionBanner incomplete';
    banner.innerHTML=`<div><b>⚠️ Giornata incompleta</b><div class="completionCount">Hai ancora ${missing.length} ${missing.length===1?'scelta':'scelte'} da fare.</div><div class="missingList">${missingTextByMeal(p,d)}</div></div><button id="goFirstMissing" class="primary">Vai alla prima mancante</button>`;
    $('goFirstMissing').onclick=()=>{const first=missing[0]?.c;if(first){expandedCats.add(first.id);renderToday();scrollToCategory(first.id)}};
  }else{
    banner.className='completionBanner complete';
    banner.innerHTML=`<div><b>✅ Giornata completa</b><div class="completionCount">${hasFreeMeal(p,currentDate)?'Hai completato tutte le sezioni previste. Il pasto libero è già considerato completo.':'Hai scelto 1 alimento in ogni sezione.'}</div></div><button id="openSummaryFromComplete">Riepilogo menu</button>`;
    $('openSummaryFromComplete').onclick=()=>openMenuOverlay(currentDate);
  }
  $('freqInfo').innerHTML=minimumInfo(p,currentDate);
  $('meals').innerHTML='';

  for(const meal of p.meals){
    const free=isFreeMeal(currentDate,meal);
    const doneCount=free?meal.categories.length:meal.categories.filter(c=>selectedItem(p,d,c)).length;
    const mealMissing=free?0:meal.categories.length-doneCount;
    const sec=document.createElement('section');sec.className='meal'+(free?' freeMeal':'');
    sec.innerHTML=`<div class="mealhead">
      <div><div class="mealEyebrow">PASTO</div><h2>${meal.label}</h2></div>
      <div class="mealStats">${free?'<b>🍽️ Pasto libero</b><span class="mealProgress done">automaticamente completo</span>':`<b>${mealTotal(p,d,meal)} kcal</b><span class="mealProgress ${mealMissing?'pending':'done'}">${doneCount}/${meal.categories.length} scelte</span>`}</div>
    </div>`;

    if(free){
      const freeBox=document.createElement('div');freeBox.className='freeMealBox';
      freeBox.innerHTML='<div class="freeMealIcon">🎉</div><div><b>Pasto libero</b><p>Non devi selezionare alimenti. Questo pasto viene considerato completo automaticamente e non entra nella lista della spesa.</p></div>';
      sec.appendChild(freeBox);
      const footer=document.createElement('div');footer.className='mealFooter done';footer.innerHTML=`✓ <b>${meal.label} completa · pasto libero</b>`;
      sec.appendChild(footer);$('meals').appendChild(sec);continue;
    }

    meal.categories.forEach((c,idx)=>{
      const meta=categoryMeta(c),chosen=selectedItem(p,d,c),isOpen=!chosen||expandedCats.has(c.id),partnerPick=partnerChoiceFor(p,meal,c,currentDate);
      const box=document.createElement('div');
      box.className=`choiceStep ${chosen?'choiceComplete':'choiceMissing'} kind-${meta.kind}`;
      box.id='choice_'+c.id;
      box.innerHTML=`<div class="choiceHeader">
        <div class="stepNumber">${idx+1}</div>
        <div class="choiceTitle"><div class="choiceKicker">SEZIONE ${idx+1} DI ${meal.categories.length}</div><div class="choiceLabel">${meta.icon} ${c.label}</div><div class="choiceHint">${chosen?'Scelta effettuata':'Scegli 1 alternativa'}</div></div>
        <div class="choiceStatus ${chosen?'ok':'todo'}">${chosen?'✓ COMPLETA':'DA SCEGLIERE'}</div>
      </div>
      ${chosen?`<div class="chosenRow"><div><b>${chosen.name}${foodAmount(chosen)?' — '+foodAmount(chosen):''}</b><small>${chosen.kcal} kcal${d.oneOffs?.[c.id]?.id===chosen.id?' · SOLO PER QUESTO GIORNO':''}</small></div>${foodUsageMarkup(chosen,usage)}<button class="changeChoice">${isOpen?'Chiudi':'Cambia'}</button>${d.oneOffs?.[c.id]?.id===chosen.id?'<button class="removeOneOff danger">Annulla eccezione</button>':''}</div>`:''}
      ${partnerPick?.item&&!partnerPick.common?`<div class="partnerNotice notCommon"><span class="partnerAvatar">👥</span><div><b>${partnerPick.partner.displayName} ha scelto ${partnerPick.item.name}${foodAmount(partnerPick.item)?' — '+foodAmount(partnerPick.item):''}</b><small>ALIMENTO NON IN COMUNE: non compare tra le tue alternative.</small><button class="choosePartnerOnce">Scegli anch’io · solo questo giorno</button></div></div>`:''}
      <div class="options ${isOpen?'':'collapsed'}"></div>`;
      const opts=box.querySelector('.options');
      box.querySelector('.removeOneOff')?.addEventListener('click',async()=>{const date=currentDate,next=structuredClone(dayDoc(p.id,date));delete next.selections[c.id];delete next.oneOffs[c.id];expandedCats.add(c.id);try{await saveDay(p.id,date,next)}catch(e){alert('Modifica non salvata: '+e.message)}});
      box.querySelector('.choosePartnerOnce')?.addEventListener('click',()=>choosePartnerOnce(p,c,currentDate,partnerPick));

      if(chosen){
        box.querySelector('.changeChoice').onclick=()=>{
          if(expandedCats.has(c.id))expandedCats.delete(c.id);else expandedCats.add(c.id);
          renderToday();if(!isOpen)scrollToCategory(c.id);
        };
      }

      const sortedItems=[...c.items].sort((a,b)=>a.name.localeCompare(b.name,'it',{sensitivity:'base'}));
      for(const it of sortedItems){
        const b=document.createElement('button');b.className='opt';
        const sel=d.selections?.[c.id]===it.id;if(sel)b.classList.add('selected');
        const partnerSelected=!!(partnerPick?.common&&partnerPick.matchId===it.id);if(partnerSelected)b.classList.add('partnerSelected');
        const block=blockedReason(p,currentDate,c.id,it.id,d);b.disabled=!sel&&!!block;
        b.innerHTML=`<span class="foodOptionText">${safeText(it.name)}${foodAmount(it)?' — '+foodAmount(it):''}<small>${it.kcal} kcal</small>${partnerSelected?`<span class="partnerPickBadge">👥 ${partnerPick.partner.displayName} ha scelto questo${foodAmount(partnerPick.item)?' · '+foodAmount(partnerPick.item):''}</span>`:''}${block&&!sel?`<span class="limit">${safeText(block)}</span>`:''}</span>${foodUsageMarkup(it,usage)}`;
        b.onclick=async()=>{
          if(sel){expandedCats.delete(c.id);renderToday();return}
          const date=currentDate,nd=structuredClone(dayDoc(p.id,date));nd.selections||={};
          const wasMissing=!selectedItem(p,d,c);nd.selections[c.id]=it.id;nd.oneOffs||={};delete nd.oneOffs[c.id];
          expandedCats.delete(c.id);
          if(wasMissing){
            const next=nextMissingCategory(p,nd,c.id);
            if(next){expandedCats.add(next.id);scrollAfterRender=next.id}
            else if(missingCategories(p,nd).length===0){scrollAfterRender='__TOP__'}
          }
          b.disabled=true;try{await saveDay(p.id,date,nd)}catch(e){alert('Scelta non salvata: '+e.message);renderToday()}
        };
        opts.appendChild(b)
      }
      sec.appendChild(box)
    });

    const footer=document.createElement('div');footer.className=`mealFooter ${mealMissing?'pending':'done'}`;
    footer.innerHTML=mealMissing?`⚠️ <b>${meal.label} incompleta:</b> mancano ${mealMissing} ${mealMissing===1?'scelta':'scelte'}.`:`✓ <b>${meal.label} completa</b>`;
    sec.appendChild(footer);$('meals').appendChild(sec)
  }

  if(scrollAfterRender){
    const id=scrollAfterRender;scrollAfterRender=null;
    if(id==='__TOP__')requestAnimationFrame(()=>setTimeout(()=>window.scrollTo({top:0,behavior:'smooth'}),180));
    else scrollToCategory(id);
  }
}
function selectedOccurrences(p,tag,excludeDate=null,excludeCat=null){const arr=[];for(const d of days.filter(x=>x.profileId===p.id))for(const c of activeCats(p,d.date)){if(d.date===excludeDate&&c.id===excludeCat)continue;if(selectedItem(p,d,c)?.tags?.includes(tag))arr.push(d.date)}return arr}
function violatesRolling(existing,candidate,maxCount,windowDays){
  const nearby=existing.filter(date=>date>=addDays(candidate,1-windowDays)&&date<=addDays(candidate,windowDays-1));
  const starts=new Set([candidate,...nearby.filter(date=>date<=candidate)]);
  for(const start of starts){const end=addDays(start,windowDays-1);if(candidate<=end&&nearby.filter(date=>date>=start&&date<=end).length+1>maxCount)return true}return false;
}
function itemLimitReason(p,date,catId,it){for(const r of p.rules||[]){if(!it.tags?.includes(r.tag))continue;if(r.disabledWhen&&p.conditions?.[r.disabledWhen])return r.label+' non disponibile';if(r.maxCount&&violatesRolling(selectedOccurrences(p,r.tag,date,catId),date,r.maxCount,r.days||7))return `limite ${r.maxCount} ogni ${r.days||7} giorni`}return ''}
function blockedReason(p,date,catId,itemId,d){const c=allCats(p).find(x=>x.id===catId),it=c?.items.find(x=>x.id===itemId);return it?itemLimitReason(p,date,catId,it):''}
function minimumInfo(p,date){const txt=[];for(const r of p.minimums||[]){const from=addDays(date,1-(r.days||7));const n=selectedOccurrences(p,r.tag).filter(x=>x>=from&&x<=date).length;txt.push(`${r.label}: ${n}/${r.minCount} minimo negli ultimi ${r.days||7} giorni`)}return txt.join(' · ')}
$('prevDay').onclick=()=>moveMenuDay(-1);$('nextDay').onclick=()=>moveMenuDay(1);
$('openSelectedPeriod').onclick=()=>activatePlanningPeriod(activePlanningPeriod().id);
$('goActualToday').onclick=()=>openActualToday(true);
$('copyFirstWeek').onclick=async()=>{
  const p=profiles[currentProfileId];if(!p)return;const range=planBounds();
  const target=addDays(range.from,7);
  if(target>range.to){alert('Il periodo non contiene una seconda settimana completa.');return}
  if(!confirm(`Copiare i primi 7 giorni di ${p.displayName} nella seconda settimana?`))return;
  const n=await copyWeekForProfiles([p.id],range.from,target,range.to);
  alert(`Copiati ${n} giorni nella seconda settimana.`);
};
$('clearDay').onclick=async()=>{if(confirm('Azzero questo giorno?'))await deleteDoc(doc(db,'households',householdId,'days',`${currentProfileId}_${currentDate}`))};
$('planningPeriodForm').onsubmit=e=>{e.preventDefault();createPlanningPeriod()};
for(const id of ['startDate','endDate'])$(id).addEventListener('input',()=>{periodFormDirty=true});
$('planningPeriodSelect').onchange=e=>activatePlanningPeriod(e.target.value);
$('newPlanningPeriod').onclick=openPlanningPeriodDialog;
$('cancelPlanningPeriod').onclick=()=>$('planningPeriodDialog').close();
$('planningPeriodDialog').addEventListener('close',()=>{periodFormDirty=false});
$('todayDateSelect').onchange=e=>setCurrentDate(e.target.value);
function normalizeName(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function legacyPlanBounds(){
  const ps=Object.values(profiles).filter(p=>p.startDate&&p.endDate);
  if(!ps.length)return{from:isoToday(),to:addDays(isoToday(),13)};
  return{from:ps.map(p=>p.startDate).sort()[0],to:ps.map(p=>p.endDate).sort().at(-1)}
}
function planBounds(){const p=activePlanningPeriod();return{from:p.from,to:p.to,periodId:p.id}}
function shopRange(){
  const b=planBounds();let from=b.from,to=b.to;
  if(shopRangeMode==='week1')to=addDays(from,6);
  else if(shopRangeMode==='week2'){from=addDays(b.from,7);to=addDays(from,6)}
  else if(shopRangeMode==='custom'){from=shopCustomStart||b.from;to=shopCustomEnd||b.to}
  from=from<b.from?b.from:from>b.to?b.to:from;to=to>b.to?b.to:to<b.from?b.from:to;if(from>to)to=from;
  return{from,to,periodId:b.periodId}
}
function shopRangeLabel(r=shopRange()){return `${fmt(r.from,true)} → ${fmt(r.to,true)}`}
function dateInProfileRange(p,date,r){return date>=r.from&&date<=r.to}
function intersectionDays(p,r){return datesBetween(r.from,r.to).length}
function syncShopPeriodControls(){
  for(const id of ['shopPeriod','portionPeriod'])if($(id)){$(id).value=shopRangeMode;const opt=$(id).querySelector('option[value=week2]');if(opt)opt.disabled=addDays(planBounds().from,7)>planBounds().to;}
  for(const prefix of ['shop','portion']){
    const wrap=$(prefix+'CustomRange');if(wrap)wrap.classList.toggle('hidden',shopRangeMode!=='custom');
    const s=$(prefix+'CustomStart'),e=$(prefix+'CustomEnd');if(s)s.value=shopCustomStart||planBounds().from;if(e)e.value=shopCustomEnd||planBounds().to;
  }
}
function setShopPeriod(mode,from=null,to=null){shopRangeMode=mode;if(from)shopCustomStart=from;if(to)shopCustomEnd=to;syncShopPeriodControls();renderShopping();renderPortions()}
function collectShop(range=shopRange()){
  const map=new Map();
  for(const p of Object.values(profiles)){
    for(const d of days.filter(x=>x.profileId===p.id&&dateInProfileRange(p,x.date,range))){
      for(const c of activeCats(p,d.date)){
        const it=selectedItem(p,d,c);if(!it)continue;
        const unit=it.grams!=null?'g':it.unit||'porzioni';
        const key=normalizeName(it.name)+(unit==='g'?'':'|'+unit);
        if(!map.has(key))map.set(key,{key,legacyKey:it.name.toLowerCase(),name:it.name,grams:it.grams!=null?0:null,count:0,unit,department:it.department||'Altro',extra:false,categoryLabels:[],sourceDepartments:[],servings:[]});
        const x=map.get(key);x.servings.push({person:p.displayName,amount:Number(it.grams??it.quantity??1),unit,date:d.date});x.count+=it.grams!=null?1:Number(it.quantity??1);if(it.grams!=null)x.grams+=Number(it.grams);
        if(c.label&&!x.categoryLabels.includes(c.label))x.categoryLabels.push(c.label);
        if(it.department&&!x.sourceDepartments.includes(it.department))x.sourceDepartments.push(it.department)
      }
    }
    const nd=intersectionDays(p,range);
    for(const sp of p.supplements||[]){
      if(!nd)continue;const key=normalizeName(sp.name);
      if(!map.has(key))map.set(key,{key,legacyKey:sp.name.toLowerCase(),name:sp.name,count:0,grams:null,department:sp.department||'Integratori',extra:false,unit:sp.unit,categoryLabels:[],sourceDepartments:[sp.department||'Integratori']});
      map.get(key).count+=(sp.qtyPerDay||0)*nd
    }
  }
  return [...map.values()].map(x=>({...x,department:correctGeneralDepartment(x)}))
}
function correctGeneralDepartment(x){return storeMappings[generalMappingId(x.name)]?.department||PCShopping.inferDepartment(x)}
function generalMappingId(name){return idSafe('general|'+normalizeName(name))}
function selectedShopStore(){return $('shopSort')?.value==='tosano'?TOSANO_STORE_ID:'general'}
function allShopItems(range=shopRange()){return collectShop(range).concat(extras.filter(e=>!e.deleted&&extraInPeriod(e,range)).map(e=>({...e,key:'extra:'+e.id,extra:true,categoryLabels:[],sourceDepartments:[e.department||'Altro']}))).map(x=>({...x,department:correctGeneralDepartment(x)}))}

function qty(x){const adj=shoppingAdjustment(x);if(adj)return `${Number(adj.amount).toLocaleString('it-IT')} ${adj.unit}`;return baseQty(x)}
function baseQty(x){if(x.extra)return `${x.qty||''} ${x.unit||''}`.trim();if(x.grams!=null&&x.grams>0)return x.grams>=1000?`${(x.grams/1000).toLocaleString('it-IT',{maximumFractionDigits:2})} kg`:`${Math.round(x.grams)} g`;return `${x.count} ${x.unit||'porzioni'}`}
const PIECE_WEIGHTS={
  'lattuga':[200,400],'lattuga iceberg':[300,600],'pomodori per insalata':[120,200],'pomodoro da insalata':[120,200],'patate':[120,220],'albicocche':[35,50],'arance':[160,220],'banana':[100,140],'carciofi':[180,250],'carote':[80,120],'cavolfiore':[700,1200],'cetrioli':[200,300],
  'cipolle':[120,180],'clementine':[70,100],'fichi':[40,60],"fichi d india":[90,130],'finocchi':[250,350],'mandaranci':[100,150],'mandarini':[80,110],
  'mela':[130,180],'melagrana':[250,400],'melanzane':[250,400],'melone':[900,1500],'nespole':[30,50],'peperoni':[180,280],'pera':[150,220],
  'pesca':[160,220],'pomodori da insalata':[120,200],'pompelmo':[250,400],'pompelmo rosa':[250,400],'porri':[200,350],'prugne':[50,80],
  'broccolo a testa':[400,700],'cavolo broccolo verde':[400,700],'zucchine':[150,250],'uova intere':[55,65],"albume d uovo":null
};
function approxPieces(x){
  if(!x)return '';const a=shoppingAdjustment(x);let grams=a?(a.unit==='kg'?Number(a.amount)*1000:a.unit==='g'?Number(a.amount):0):Number(x.grams||0);
  if(!grams)return '';const n=normalizeName(x.name);let w=PIECE_WEIGHTS[n];
  if(!w&&/^pomodor[io] (da|per) insalata$/.test(n))w=[120,200];
  if(!w)return '';const lo=Math.max(1,Math.ceil(grams/w[1])),hi=Math.max(lo,Math.ceil(grams/w[0]));
  return `≈ ${lo===hi?lo:lo+'–'+hi} pz · stima ${w[0]}–${w[1]} g/pz`;
}
function servingsText(x){const groups=new Map();for(const v of x.servings||[]){const k=JSON.stringify([v.person,v.amount,v.unit]);groups.set(k,(groups.get(k)||0)+1)}return [...groups].map(([k,n])=>{const [p,a,u]=JSON.parse(k);return `${p}: ${a} ${u} × ${n} pasti`}).join(' · ')}
const GENERAL_DEPTS=PCShopping.departments;
const TOSANO_AISLES=[
  ['0A','Frutta'],['0B','Verdura'],['0C','Carne fresca'],['0D','Carne congelata'],['0E','Pesce fresco'],['0F','Pesce congelato'],
  ['1','Acque · frutta secca'],['2','Bibite · energy drink · tè'],['3','Bibite · succhi'],['4','Birre'],['5','Spumanti · aperitivi'],['6','Vini'],['7','Liquori'],
  ['8','Confetture · caffè · tisane'],['9','Patatine · salatini · gallette'],['10','Merende · biscotti'],['11','Dolci · cereali · miele'],['12','Pane · crackers · grissini'],
  ['13','Pasta'],['14','Riso · legumi · scatolame'],['15','Olio · tonno · acciughe'],['16','Farine · passate · sughi'],['17','Animali'],['18','Casa · giardinaggio'],
  ['19','Detergenti casa'],['20','Detersivi piatti e bucato'],['21','Carta casa'],['22','Tovaglioli · pellicole · plastiche'],['23','Igiene persona'],['24','Parafarmacia · corpo'],
  ['25','Latte speciale · maionese · ketchup'],['26','Uova · salse · panna'],['27','Latticini · fresco'],['28','Salumi · pasta fresca · gelati']
];
const TOSANO_RANK=Object.fromEntries(TOSANO_AISLES.map((x,i)=>[x[0],i]));
function aisleLabel(code){const a=TOSANO_AISLES.find(x=>x[0]===code);return a?`${a[0]} · ${a[1]}`:'❓ Reparto sconosciuto'}
function mappingDocId(name){return idSafe(`${TOSANO_STORE_ID}|${normalizeName(name)}`)}
function manualAisle(name){return storeMappings[mappingDocId(name)]?.aisle||null}
function hasAny(s,words){return words.some(w=>s.includes(w))}
function inferTosanoAisle(x){
  const manual=manualAisle(x.name);if(manual&&TOSANO_AISLES.some(a=>a[0]===manual))return manual;
  if(x.storeId===TOSANO_STORE_ID&&TOSANO_AISLES.some(a=>a[0]===x.aisle))return x.aisle;
  const n=normalizeName(x.name),dep=normalizeName(x.department),cats=normalizeName((x.categoryLabels||[]).join(' ')),all=`${n} ${dep} ${cats}`;
  const frozen=hasAny(n,['surgel','congel','frozen']);
  // Specific product identity wins over generic categories and packaging words.
  if(/\btonno\b/.test(n)&&!/fresco|trancio|bistecca|filetto fresco/.test(n))return'15';
  if(/nutella|crema.*nocciole|cioccolato spalmabile/.test(n))return'8';
  if(/^latte\b/.test(n)&&!/detergente|corpo|solare/.test(n))return /speciale|infanzia|soia|avena|riso|mandorla|senza lattosio/.test(n)?'25':'27';
  if(/ricotta|yogurt|fiocchi di latte|mozzarella|grana|parmigiano|feta/.test(n))return'27';
  if(/^pasta\b/.test(n))return /fresca/.test(n)?'28':'13';
  if(/^farina\b|farina di/.test(n))return'16';
  if(/^pomodor[io]\b/.test(n))return /passat|sugo|pelat|conserva/.test(n)?'16':'0B';
  if(/^(pesca|pesche|mela|mele|banana|banane|pera|pere)$/.test(n))return'0A';

  if(hasAny(n,['birra','radler']))return'4';
  if(hasAny(n,['spumante','prosecco','champagne','aperitivo','vino liquoroso']))return'5';
  if((n.includes('vino')||n.includes('magnum'))&&!n.includes('aceto'))return'6';
  if(/\b(vodka|gin|grappa|amaro|liquore)\b/.test(n))return'7';
  if(hasAny(n,['carta igienica','tovaglia']))return'21';
  if(hasAny(n,['tovagliol','pellicol','plastica','piatti monouso','bicchieri monouso','picnic','incontinenza']))return'22';
  if(hasAny(n,['detersivo piatti','detersivo bucato','detersivi piatti','detersivi bucato']))return'20';
  if(hasAny(n,['ammorbidente','candeggina','smacchiatore','sgrassatore','detergente casa','wc','anticalcare']))return'19';
  if(hasAny(n,['dentifric','spazzolin','deodorant','shampoo','balsamo capelli','crema viso','crema corpo','depilator']))return'23';
  if(hasAny(n,['fazzolett','sapone intimo','cerott','docciaschiuma','bagnoschiuma','struccant','spugna corpo','parafarmacia']))return'24';
  if(hasAny(n,['lettiera','cibo gatto','cibo cane','crocchette gatto','crocchette cane','guinzaglio','insetticida']))return'17';
  if(hasAny(n,['scopa','tappeto','guanti','sacchi','profumo casa','lumini','cucito','giardinaggio']))return'18';
  if(hasAny(n,['maionese','ketchup','latte infanzia','omogeneizzato']))return'25';
  if(hasAny(n,['panna','latte condensato','cotechino','salsa']))return'26';
  if(hasAny(n,['sottaceto','sott aceto','pasta fresca','gelato']))return'28';
  if(hasAny(n,['marmellata','confettura','cioccolato spalmabile','caffe','capsule caffe','tisana']))return'8';
  if(hasAny(n,['patatine','salatini','gallette','preparato per dolci','senza glutine']))return'9';
  if(hasAny(n,['biscott','merenda']))return'10';
  if(hasAny(n,['cioccolat','caramell','miele','zucchero','snack','muesli','cereali','fiocchi d avena','avena','flakes','barretta']))return'11';
  if(hasAny(n,['fette biscottate','cracker','grissin','tarall','pane']))return'12';
  if(n.includes('pasta')&&!n.includes('pasta fresca')&&!n.includes('pasta integrale al pomodoro fresco'))return'13';
  if(hasAny(n,['riso','quinoa','lenticch','ceci','fagioli','piselli secchi','legumi','aduki','borlotti','cannellini','dado','piatto pronto','etnico']))return'14';
  if(/\bolio\b|tonno sott olio|tonno in scatola|carne in scatola|acciugh/.test(n))return'15';
  if(hasAny(n,['farina','polenta','passata','sugo','pesto']))return'16';
  if(hasAny(n,['acqua naturale','acqua frizzante'])||n==='acqua'||n==='acque')return'1';
  if(hasAny(n,['energy drink','bicarbonato','te freddo','the freddo','ice tea']))return'2';
  if(hasAny(n,['succo','aloe','coca cola','coca-cola','aranciata','bibita']))return'3';
  if(dep.includes('integratori'))return'24';
  if(dep.includes('frutta secca')||hasAny(n,['mandorle','noci','nocciole','pistacchi','anacardi','semi']))return'1';
  if(dep.includes('carne'))return frozen?'0D':'0C';
  if(dep.includes('pesce')){
    if(hasAny(n,['sott olio','in scatola','acciugh']))return'15';
    return frozen?'0F':'0E'
  }
  if(dep.includes('salumi'))return'28';
  if(dep.includes('latticini')||dep.includes('uova')){if(n.includes('uova')||n.includes('albume'))return'26';return'27'}
  if(cats.includes('frutta')&&!cats.includes('frutta secca'))return'0A';
  if(cats.includes('verdura'))return'0B';
  if(dep.includes('frutta e verdura')){
    const FRUIT=['albicoc','amarene','arance','banana','cilieg','clement','cocomero','fichi','lampon','mandar','mela','melagrana','melone','mirtill','more','nespole','pera','pesca','pompelmo','prugne','ribes','uva','frutta fresca'];
    if(hasAny(n,FRUIT))return'0A';return'0B'
  }
  if(dep.includes('legumi')||cats.includes('legume'))return'14';
  if(dep.includes('cereali')||dep.includes('pane'))return'12';
  if(dep.includes('condimenti'))return'16';
  if(dep.includes('bevande'))return'3';
  if(dep.includes('igiene'))return'24';
  if(dep.includes('casa'))return'18';
  return null
}
function generalRank(dep){const i=GENERAL_DEPTS.indexOf(dep||'Altro');return i<0?999:i}
function shopSortMode(){return alphaPeek?'alpha':($('shopSort')?.value||'dept')}
function initialLetter(name){
  const s=String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  const c=s[0]||'#';return /^[A-Z]$/.test(c)?c:'#'
}
function shopGroup(x,mode){if(mode==='alpha')return initialLetter(x.name);if(mode==='tosano')return inferTosanoAisle(x)||'?';return x.department||'Altro'}
function compareShop(a,b,mode){
  if(mode==='alpha')return a.name.localeCompare(b.name,'it',{sensitivity:'base'});
  if(mode==='tosano'){const aa=inferTosanoAisle(a),bb=inferTosanoAisle(b),ra=aa==null?999:(TOSANO_RANK[aa]??998),rb=bb==null?999:(TOSANO_RANK[bb]??998);return ra-rb||a.name.localeCompare(b.name,'it')}
  return generalRank(a.department)-generalRank(b.department)||(a.department||'').localeCompare(b.department||'','it')||a.name.localeCompare(b.name,'it')
}
function rangeCheckId(x,r=shopRange()){return idSafe(`v18|${r.periodId||activePlanningPeriod().id}|${r.from}|${r.to}|${x.key}`)}
function oldRangeCheckId(x,r=shopRange()){return idSafe(`v9|${r.from}|${r.to}|${x.key}`)}
function itemChecked(x,r=shopRange()){
  const specific=checks[rangeCheckId(x,r)];if(specific)return !!specific.checked&&(!specific.basis||specific.basis===shoppingBasis(x));
  // Only dated v9 checks may be read in the legacy period. Never reuse undated checks.
  if(isLegacyPeriod(r.periodId)){const old=checks[oldRangeCheckId(x,r)];return !!old?.checked&&old.rangeFrom===r.from&&old.rangeTo===r.to}
  return false;
}
function shopContainer(){return shoppingModeOpen?$('shopModeOverlay'):$('shoppingList')}
function currentShopScroll(){return shoppingModeOpen?$('shopModeOverlay').scrollTop:window.scrollY}
function restoreShopScroll(v){requestAnimationFrame(()=>setTimeout(()=>{if(shoppingModeOpen)$('shopModeOverlay').scrollTop=v;else window.scrollTo({top:v,behavior:'auto'})},30))}
async function checkShopItem(x,checked){
  const r=shopRange(),cid=rangeCheckId(x,r),data={checked,key:x.key,periodId:r.periodId,rangeFrom:r.from,rangeTo:r.to,basis:shoppingBasis(x),updatedAt:Date.now()};
  try{queueLocal('checks',cid,data);checks[cid]=data;renderShopping();renderPortions();window.PCSavings?.render()}catch(e){alert('Spunta non salvata: '+e.message);renderShopping()}
}
function shopMeta(x,mode){
  if(mode==='tosano'){
    const a=inferTosanoAisle(x);return a?`Iper Tosano · ${aisleLabel(a)}`:'Iper Tosano · reparto da assegnare'
  }
  return x.department||'Altro'
}
function addShopGroupHeader(box,group,mode,fullscreen){
  const h=document.createElement('div');h.className='dept shopGroupHeader'+(fullscreen?' shopGroupBig':'');h.dataset.group=group;
  h.dataset.letterHeader=mode==='alpha'?group:'';
  if(mode==='tosano')h.textContent=group==='?'?'❓ Reparto sconosciuto':`Reparto ${aisleLabel(group)}`;
  else if(mode==='alpha')h.textContent=group;else h.textContent=group;
  box.appendChild(h)
}
function renderShopRow(box,x,r,mode,fullscreen){
  const done=itemChecked(x,r);
  const row=document.createElement('div');row.className='shoprow'+(done?' checked':'')+(fullscreen?' shoprowMode':'');row.dataset.itemKey=x.key;
  const pieces=approxPieces(x),aisle=inferTosanoAisle(x),manual=!!manualAisle(x.name);
  row.innerHTML=`<input type="checkbox" ${done?'checked':''}><div class="shopMain"><b>${safeText(x.name)}</b>${x.extra?'<span class="extraBadge">EXTRA</span>':''}<div class="muted shopMeta">${safeText(shopMeta(x,mode))}</div><div class="servings">${safeText(servingsText(x))}</div>${true?`<button class="aisleEdit ${aisle?'':'unknown'}">${selectedShopStore()===TOSANO_STORE_ID?(aisle?'Cambia reparto Tosano · '+aisle:'Assegna reparto'):'Cambia reparto'}</button>`:''}</div><div class="shopQty"><b>${qty(x)}</b>${shoppingAdjustment(x)?`<small>Previsti: ${baseQty(x)}</small>`:''}<button class="editShopQuantity">Modifica quantità</button>${pieces?`<small>${pieces}</small>`:''}${x.extra?'<button class="danger deleteExtra">Elimina</button>':''}</div>`;
  row.querySelector('.editShopQuantity').onclick=()=>editShoppingQuantity(x);
  row.querySelector('input').onchange=e=>checkShopItem(x,e.target.checked);
  row.querySelector('.aisleEdit')?.addEventListener('click',()=>openAisleModal(x));
  row.querySelector('.deleteExtra')?.addEventListener('click',()=>{if(!confirm(`Eliminare "${x.name}" dagli EXTRA?`))return;try{queueLocal('extras',x.id,{deleted:true,periodId:x.periodId,updatedAt:Date.now()});extras=extras.filter(e=>e.id!==x.id);renderShopping()}catch(e){alert('Extra non eliminato: '+e.message)}});
  box.appendChild(row)
}
function renderShopList(box,{fullscreen=false}={}){
  if(!box)return;
  const r=shopRange(),mode=shopSortMode();
  let arr=allShopItems(r).sort((a,b)=>compareShop(a,b,mode));
  if(hideDone)arr=arr.filter(x=>!itemChecked(x,r));
  box.innerHTML='';

  if(alphaPeek){
    const bar=document.createElement('div');bar.className='alphaPeekBar';
    bar.innerHTML=`<span>Ricerca rapida A–Z</span><button>Torna a ${$('shopSort')?.selectedOptions?.[0]?.textContent||'lista'}</button>`;
    bar.querySelector('button').onclick=()=>{const p=alphaPeek;alphaPeek=null;renderShopping();restoreShopScroll(p.scrollPos)};
    box.appendChild(bar)
  }

  if(mode==='alpha'){
    const byLetter=Object.fromEntries(ALPHABET.map(l=>[l,[]]));
    for(const x of arr){
      const l=initialLetter(x.name);
      if(byLetter[l])byLetter[l].push(x)
    }
    for(const letter of ALPHABET){
      addShopGroupHeader(box,letter,'alpha',fullscreen);
      const items=byLetter[letter];
      if(!items.length){
        const empty=document.createElement('div');
        empty.className='alphaEmptySection';
        empty.textContent=`Nessun prodotto con la lettera ${letter}`;
        box.appendChild(empty);
      }else{
        for(const x of items)renderShopRow(box,x,r,mode,fullscreen)
      }
    }
    return
  }

  let last='';
  for(const x of arr){
    const group=shopGroup(x,mode);
    if(group!==last){last=group;addShopGroupHeader(box,group,mode,fullscreen)}
    renderShopRow(box,x,r,mode,fullscreen)
  }
  if(!arr.length)box.innerHTML='<div class="emptyHistory">Nessun prodotto nel periodo selezionato.</div>'
}
function renderShopping(){
  if(!householdId)return;syncShopPeriodControls();const r=shopRange(),arr=allShopItems(r);
  renderShopList($('shoppingList'));
  if($('shopInfo'))$('shopInfo').textContent=`${arr.length} voci · ${shopRangeLabel(r)}`;
  if(shoppingModeOpen){renderShopList($('shopModeList'),{fullscreen:true});$('shopModeInfo').textContent=`${$('shopSort').selectedOptions[0].textContent} · ${shopRangeLabel(r)}`;$('shopModeRemaining').textContent=`${arr.filter(x=>!itemChecked(x,r)).length} da prendere`}
  renderAlphaIndex();
  renderShopBudget();
  cacheShoppingSnapshot();
  window.PCSavings?.render();
  if(alphaResultLetter&&!$('alphaResultOverlay')?.classList.contains('hidden'))renderAlphaResult()
}
function openAisleModal(x){
  const store=selectedShopStore(),tosano=store===TOSANO_STORE_ID,sel=$('aisleSelect');
  sel.innerHTML='<option value="AUTO">Automatico</option>'+(tosano?TOSANO_AISLES.map(a=>`<option value="${a[0]}">${safeText(aisleLabel(a[0]))}</option>`):GENERAL_DEPTS.map(d=>`<option value="${safeText(d)}">${safeText(d)}</option>`)).join('');
  sel.value=(tosano?manualAisle(x.name):storeMappings[generalMappingId(x.name)]?.department)||'AUTO';
  $('aisleTitle').textContent=tosano?'Reparto Iper Tosano':'Reparto generale';$('aisleItemName').textContent=x.name;$('aisleModal').dataset.itemName=x.name;$('aisleModal').dataset.store=store;$('aisleModal').classList.remove('hidden');
}
$('cancelAisle')?.addEventListener('click',()=>$('aisleModal').classList.add('hidden'));
$('saveAisle')?.addEventListener('click',()=>{const name=$('aisleModal').dataset.itemName,v=$('aisleSelect').value,store=$('aisleModal').dataset.store,tosano=store===TOSANO_STORE_ID,id=tosano?mappingDocId(name):generalMappingId(name),data={storeId:store,name,...(tosano?{aisle:v==='AUTO'?null:v}:{department:v==='AUTO'?null:v}),updatedAt:Date.now()};try{queueLocal('storeMappings',id,data);storeMappings[id]=data;$('aisleModal').classList.add('hidden');renderShopping()}catch(e){alert(e.message)}});
$('shopSort').onchange=()=>{alphaPeek=null;renderShopping()};
$('hideChecked').onclick=()=>{hideDone=!hideDone;$('hideChecked').textContent='Nascondi presi: '+(hideDone?'SÌ':'NO');renderShopping()};
$('addExtra').onclick=openExtraModal;
$('cancelExtra').onclick=()=>{$('modal').classList.add('hidden');extraTargetRange=null};
$('saveExtra').onclick=saveExtraForPeriod;
$('shareShop').onclick=async()=>{const r=shopRange(),arr=allShopItems(r);const text=['LISTA DELLA SPESA',shopRangeLabel(r),'',...arr.map(x=>`• ${x.name}: ${qty(x)}${approxPieces(x)?' · '+approxPieces(x):''}${x.extra?' [EXTRA]':''}`)].join('\n');if(navigator.share)try{await navigator.share({title:'Spesa PianoCasa',text})}catch{}else{await navigator.clipboard.writeText(text);alert('Lista copiata')}};
for(const id of ['shopPeriod','portionPeriod'])$(id)?.addEventListener('change',e=>setShopPeriod(e.target.value));
for(const prefix of ['shop','portion']){
  $(prefix+'CustomStart')?.addEventListener('change',e=>{shopCustomStart=e.target.value;setShopPeriod('custom')});
  $(prefix+'CustomEnd')?.addEventListener('change',e=>{shopCustomEnd=e.target.value;setShopPeriod('custom')});
}
$('startShopping')?.addEventListener('click',()=>{try{setBudgetLock(true)}catch(e){alert(e.message);return}shoppingModeOpen=true;$('shopModeOverlay').classList.remove('hidden');document.body.classList.add('shoppingModeOpen');$('shopModeOverlay').scrollTop=0;renderShopping()});
$('closeShopMode')?.addEventListener('click',()=>{shoppingModeOpen=false;alphaPeek=null;$('shopModeOverlay').classList.add('hidden');document.body.classList.remove('shoppingModeOpen');renderAlphaIndex()});
$('nextShopGroup')?.addEventListener('click',()=>{
  const ov=$('shopModeOverlay'),heads=[...$('shopModeList').querySelectorAll('.shopGroupHeader')];if(!heads.length)return;
  const top=ov.getBoundingClientRect().top+95,next=heads.find(h=>h.getBoundingClientRect().top>top+25);(next||heads[0]).scrollIntoView({behavior:'smooth',block:'start'})
});
const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function visibleAlphaCounts(){
  const r=shopRange(),counts=Object.fromEntries(ALPHABET.map(l=>[l,0]));
  for(const x of allShopItems(r)){
    if(hideDone&&itemChecked(x,r))continue;
    const l=initialLetter(x.name);
    if(counts[l]!=null)counts[l]++
  }
  return counts
}
function renderAlphaIndex(){
  const btn=$('alphaQuickBtn');if(!btn)return;
  const visible=!!(document.querySelector('#shopping.tab.active')||shoppingModeOpen);
  btn.classList.toggle('hidden',!visible)
}
function refreshAlphaPicker(){
  const grid=$('alphaGrid');if(!grid)return;
  const counts=visibleAlphaCounts();
  grid.innerHTML=ALPHABET.map(l=>{
    const n=counts[l]||0;
    return `<button type="button" data-letter="${l}" aria-label="${n?`${l}, ${n} prodotti`:`${l}, nessun prodotto`}"><span>${l}</span><small>${n}</small></button>`
  }).join('')
}

function setupAlphaIndex(){
  const btn=$('alphaQuickBtn'),picker=$('alphaPicker'),grid=$('alphaGrid'),close=$('closeAlphaPicker');
  const result=$('alphaResultOverlay'),resultClose=$('closeAlphaResult'),change=$('changeAlphaLetter');
  const prev=$('alphaPrevLetter'),next=$('alphaNextLetter');
  if(!btn||!picker||!grid||!result||btn.dataset.ready)return;
  btn.dataset.ready='1';

  const openPicker=()=>{
    refreshAlphaPicker();
    picker.classList.remove('hidden');
  };
  const closePicker=()=>picker.classList.add('hidden');

  btn.onclick=openPicker;
  close.onclick=closePicker;
  picker.addEventListener('click',e=>{if(e.target===picker)closePicker()});

  grid.addEventListener('click',e=>{
    const b=e.target.closest('[data-letter]');
    if(!b)return;
    closePicker();
    openAlphaResult(b.dataset.letter);
  });

  resultClose.onclick=closeAlphaResult;
  change.onclick=()=>{
    result.scrollTop=0;
    result.classList.add('hidden');
    openPicker();
  };
  prev.onclick=()=>stepAlphaResult(-1);
  next.onclick=()=>stepAlphaResult(1);
}
function stepAlphaResult(delta){
  const i=ALPHABET.indexOf(alphaResultLetter);
  if(i<0)return;
  const next=ALPHABET[(i+delta+ALPHABET.length)%ALPHABET.length];
  openAlphaResult(next,false);
}
function closeAlphaResult(){
  const overlay=$('alphaResultOverlay');
  if(overlay){overlay.scrollTop=0;overlay.classList.add('hidden')}
  alphaResultLetter=null;
}
function openAlphaResult(letter,captureScroll=true){
  if(!ALPHABET.includes(letter))return;
  if(captureScroll)alphaReturnScroll=currentShopScroll();

  const overlay=$('alphaResultOverlay');
  if(!overlay)return;

  // IMPORTANT: ogni nuova lettera parte SEMPRE dall'inizio della vista dedicata.
  // Safari/iPhone mantiene lo scrollTop dell'overlay precedente (es. Z -> B)
  // se non lo azzeriamo esplicitamente.
  overlay.scrollTop=0;

  alphaResultLetter=letter;
  renderAlphaResult();
  overlay.classList.remove('hidden');

  // Secondo reset dopo il repaint: evita che WebKit ripristini la posizione
  // precedente mentre il DOM della nuova lettera viene ricostruito.
  requestAnimationFrame(()=>{
    overlay.scrollTop=0;
    requestAnimationFrame(()=>{ overlay.scrollTop=0; });
  });
}
function renderAlphaResult(){
  const overlay=$('alphaResultOverlay'),list=$('alphaResultList');
  if(!overlay||!list||!alphaResultLetter)return;

  const r=shopRange(),letter=alphaResultLetter;
  let arr=allShopItems(r)
    .filter(x=>initialLetter(x.name)===letter)
    .sort((a,b)=>a.name.localeCompare(b.name,'it'));

  if(hideDone)arr=arr.filter(x=>!itemChecked(x,r));

  $('alphaResultLetter').textContent=letter;
  $('alphaResultCount').textContent=arr.length===1?'1 prodotto':`${arr.length} prodotti`;
  list.innerHTML='';

  if(!arr.length){
    const empty=document.createElement('div');
    empty.className='alphaResultEmpty';
    empty.innerHTML=`<div class="alphaResultBigLetter">${letter}</div><b>Nessun prodotto con la lettera ${letter}</b><span>Questa sezione è vuota per il periodo selezionato.</span>`;
    list.appendChild(empty);
    return;
  }

  const header=document.createElement('div');
  header.className='alphaResultSectionTitle';
  header.textContent=letter;
  list.appendChild(header);

  for(const x of arr)renderShopRow(list,x,r,shopSortMode(),false);

}

function portionableItem(it){const d=it.department||'';return ['Carne','Pesce','Salumi','Latticini e uova','Cereali e pane','Legumi','Frutta secca e snack'].includes(d)}
function collectPortions(range=shopRange()){
  const map=new Map();
  for(const p of Object.values(profiles))for(const d of days.filter(x=>x.profileId===p.id&&dateInProfileRange(p,x.date,range)))for(const c of activeCats(p,d.date)){
    const it=selectedItem(p,d,c);if(!it||it.grams==null||!portionableItem(it))continue;const key=normalizeName(it.name);
    if(!map.has(key))map.set(key,{key,name:it.name,total:0,department:it.department,profiles:{}});const x=map.get(key);x.total+=Number(it.grams);
    if(!x.profiles[p.id])x.profiles[p.id]={name:p.displayName,total:0,sizes:{}};const pp=x.profiles[p.id];pp.total+=Number(it.grams);pp.sizes[it.grams]=(pp.sizes[it.grams]||0)+1
  }
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'it'))
}
function portionCheckId(range,itemKey,pid,grams){return idSafe(`portion18|${range.periodId||activePlanningPeriod().id}|${range.from}|${range.to}|${itemKey}|${pid}|${grams}`)}
function renderPortions(){
  const box=$('portionList');if(!box||!householdId)return;syncShopPeriodControls();const r=shopRange(),arr=collectPortions(r),shopMap=Object.fromEntries(allShopItems(r).map(x=>[x.key,x]));
  $('portionInfo').textContent=`${arr.length} alimenti · ${shopRangeLabel(r)}`;box.innerHTML='';
  if(!arr.length){box.innerHTML='<div class="emptyHistory">Completa i menu del periodo per vedere le porzioni da preparare.</div>';return}
  for(const x of arr){const bought=shopMap[x.key]?itemChecked(shopMap[x.key],r):false,card=document.createElement('section');card.className='portionCard';
    const groups=[];let totalGroups=0,doneGroups=0;
    for(const [pid,pp] of Object.entries(x.profiles))for(const [g,count] of Object.entries(pp.sizes)){const cid=portionCheckId(r,x.key,pid,g),done=!!portionChecks[cid]?.checked&&portionChecks[cid]?.count===count;totalGroups++;if(done)doneGroups++;groups.push({pid,pp,g:Number(g),count,cid,done})}
    card.innerHTML=`<div class="portionHead"><div><h3>${x.name}</h3><div class="muted">Totale ${x.total>=1000?(x.total/1000).toLocaleString('it-IT',{maximumFractionDigits:2})+' kg':Math.round(x.total)+' g'}</div></div><div class="portionStatus ${bought?'bought':'waiting'}">${bought?'✓ Acquistato':'Da acquistare'}</div></div><div class="portionProgress"><div style="width:${totalGroups?doneGroups/totalGroups*100:0}%"></div></div>`;
    for(const [pid,pp] of Object.entries(x.profiles)){
      const sec=document.createElement('div');sec.className='portionPerson';sec.innerHTML=`<div class="portionPersonHead"><b>${pp.name}</b><span>${Math.round(pp.total)} g</span></div>`;
      for(const g of groups.filter(z=>z.pid===pid).sort((a,b)=>a.g-b.g)){
        const row=document.createElement('label');row.className='portionRow'+(g.done?' done':'');row.innerHTML=`<input type="checkbox" ${g.done?'checked':''}><span><b>${g.g} g</b> × ${g.count} ${g.count===1?'porzione':'porzioni'}</span>`;
        row.querySelector('input').onchange=e=>{portionChecks[g.cid]={checked:e.target.checked,count:g.count,updatedAt:Date.now()};renderPortions();setDoc(doc(db,'households',householdId,'portionChecks',g.cid),{checked:e.target.checked,count:g.count,periodId:r.periodId,itemKey:x.key,profileId:pid,grams:g.g,rangeFrom:r.from,rangeTo:r.to,updatedAt:Date.now()})};sec.appendChild(row)
      }
      card.appendChild(sec)
    }
    box.appendChild(card)
  }
}


function sanitizeSelectionsForDate(p,date,selections={}){
  const allowed=new Set(activeCats(p,date).map(c=>c.id));
  const out={};
  for(const [cat,id] of Object.entries(selections||{}))if(allowed.has(cat)&&allCats(p).find(c=>c.id===cat)?.items.some(it=>it.id===id))out[cat]=id;
  return out;
}
async function copyDayTo(pid,srcDate,dstDate){
  const p=profiles[pid],src=days.find(x=>x.profileId===pid&&x.date===srcDate);
  if(!p||!src)return false;
  const nd={profileId:pid,date:dstDate,selections:sanitizeSelectionsForDate(p,dstDate,structuredClone(src.selections||{})),oneOffs:{},consumed:{}};
  await saveDay(pid,dstDate,nd);return true;
}
async function copyWeekForProfiles(profileIds,srcStart,dstStart,lastDate=null){
  let copied=0;
  for(const pid of profileIds){
    for(let i=0;i<7;i++)if((!lastDate||addDays(dstStart,i)<=lastDate)&&await copyDayTo(pid,addDays(srcStart,i),addDays(dstStart,i)))copied++;
  }
  return copied;
}
function dayHistorySummary(p,date,d){
  return p.meals.map(meal=>{
    if(isFreeMeal(date,meal))return `<div class="historyMeal"><b>${meal.label}</b><span>🎉 Pasto libero</span></div>`;
    const parts=meal.categories.map(c=>{const it=selectedItem(p,d,c);return it?`${it.name}${foodAmount(it)?' — '+foodAmount(it):''}`:'⚠️ mancante'}).join(' · ');
    return `<div class="historyMeal"><b>${meal.label}</b><span>${parts}</span></div>`;
  }).join('');
}
function renderHistory(){
  const box=$('historyList'),sel=$('historyProfile');if(!box||!sel||!Object.keys(profiles).length)return;
  renderPeriodCopyControls();
  if(!$('historyWeekSource').value){
    const p=profiles[currentProfileId]||Object.values(profiles)[0];
    if(p?.startDate){$('historyWeekSource').value=p.startDate;$('historyWeekTarget').value=addDays(p.startDate,7)}
  }
  const prev=sel.value||'all';
  sel.innerHTML='<option value="all">Entrambi</option>'+Object.values(profiles).sort((a,b)=>a.displayName.localeCompare(b.displayName,'it')).map(p=>`<option value="${p.id}">${p.displayName}</option>`).join('');
  if([...sel.options].some(o=>o.value===prev))sel.value=prev;
  const ids=sel.value==='all'?Object.keys(profiles):[sel.value];
  const entries=days.filter(d=>ids.includes(d.profileId)).sort((a,b)=>b.date.localeCompare(a.date)||profiles[a.profileId]?.displayName.localeCompare(profiles[b.profileId]?.displayName,'it'));
  box.innerHTML='';
  if(!entries.length){box.innerHTML='<div class="emptyHistory">Nessun menu salvato.</div>';return}
  for(const d of entries){
    const p=profiles[d.profileId];if(!p)continue;
    const miss=missingCategories(p,d).length,card=document.createElement('section');card.className='historyCard';
    card.innerHTML=`<div class="historyHead"><div><span class="profileBadge">${p.displayName}</span><h3>${fmt(d.date)}</h3></div><span class="pill ${miss?'warn':'good'}">${miss?`mancano ${miss}`:'completo'}</span></div>
      <div class="historyMeals">${dayHistorySummary(p,d.date,d)}</div>
      <div class="historyCopy"><label>Copia questo giorno a<input type="date" value="${addDays(d.date,7)}"></label><button class="copyHistoryDay">Copia giorno</button></div>`;
    const input=card.querySelector('input');
    card.querySelector('.copyHistoryDay').onclick=async()=>{if(!input.value)return;if(!confirm(`Copiare il menu di ${fmt(d.date,true)} al ${fmt(input.value,true)}?`))return;await copyDayTo(p.id,d.date,input.value);alert('Giorno copiato.')};
    box.appendChild(card)
  }
}
$('historyProfile')?.addEventListener('change',renderHistory);
$('copyHistoryWeek')?.addEventListener('click',async()=>{
  const src=$('historyWeekSource').value,dst=$('historyWeekTarget').value,mode=$('historyProfile').value;
  if(!src||!dst){alert('Scegli settimana origine e destinazione.');return}
  const ids=mode==='all'?Object.keys(profiles):[mode];
  if(!confirm(`Copiare 7 giorni dal ${fmt(src,true)} al ${fmt(dst,true)} per ${mode==='all'?'entrambi i profili':profiles[mode]?.displayName}?`))return;
  const n=await copyWeekForProfiles(ids,src,dst);alert(`Copiati ${n} giorni.`);
});
$('historyWeekSource')?.addEventListener('change',e=>{if(e.target.value&&!$('historyWeekTarget').value)$('historyWeekTarget').value=addDays(e.target.value,7)});


function openMenuOverlay(date=currentDate){
  menuOverlayDate=date;
  const u=new URL(location.href);u.searchParams.set('menu',date);history.replaceState({},'',u);
  renderMenuOverlay(date)
}
function closeMenuOverlay(){
  menuOverlayDate=null;$('menuOverlay')?.classList.add('hidden');
  const u=new URL(location.href);u.searchParams.delete('menu');history.replaceState({},'',u.pathname+u.search+u.hash)
}
function renderMenuOverlay(date){
  const ov=$('menuOverlay'),body=$('menuOverlayBody');if(!ov||!body||!Object.keys(profiles).length)return;
  ov.classList.remove('hidden');$('menuOverlayDate').textContent=fmt(date);
  body.innerHTML='';
  const ordered=Object.values(profiles).sort((a,b)=>(a.id===member?.profileId?-1:b.id===member?.profileId?1:a.displayName.localeCompare(b.displayName,'it')));
  for(const p of ordered){
    const d=dayDoc(p.id,date),miss=missingCategories(p,d),card=document.createElement('section');card.className='menuProfileCard';
    card.innerHTML=`<div class="menuProfileHead"><div><span class="profileBadge">${p.id===member?.profileId?'IL TUO PROFILO':'ALTRO PROFILO'}</span><h3>${p.displayName}</h3></div><div class="menuKcal">${totalKcal(p,d)} kcal</div></div>`;
    for(const meal of p.meals){
      const block=document.createElement('div');block.className='menuMealSummary';
      if(isFreeMeal(date,meal)){
        block.innerHTML=`<div class="menuMealTitle"><b>${meal.label}</b><span>PASTO LIBERO</span></div><div class="menuFreeMeal">🎉 Pasto libero · nessuna selezione richiesta</div>`;
      }else{
        const rows=meal.categories.map(c=>{const it=selectedItem(p,d,c);return `<div class="menuCatRow ${it?'':'missing'}"><span>${c.label}</span><b>${it?`${it.name}${foodAmount(it)?' — '+foodAmount(it):''}`:'⚠️ Da scegliere'}</b></div>`}).join('');
        block.innerHTML=`<div class="menuMealTitle"><b>${meal.label}</b><span>${mealTotal(p,d,meal)} kcal</span></div>${rows}`;
      }
      card.appendChild(block)
    }
    if(miss.length){const w=document.createElement('div');w.className='menuWarning';w.textContent=`Giornata incompleta: mancano ${miss.length} scelte.`;card.appendChild(w)}
    body.appendChild(card)
  }
}
$('closeMenuOverlay')?.addEventListener('click',closeMenuOverlay);
$('menuPrev')?.addEventListener('click',()=>openMenuOverlay(addDays(menuOverlayDate||currentDate,-1)));
$('menuNext')?.addEventListener('click',()=>openMenuOverlay(addDays(menuOverlayDate||currentDate,1)));
$('openMenuSummary')?.addEventListener('click',()=>openMenuOverlay(currentDate));


function randomSiriToken(){
  const b=new Uint8Array(24);crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
}
function mealSpeech(p,d,meal){
  if(!meal)return 'non previsto';
  if(isFreeMeal(d.date,meal))return `${meal.label}: pasto libero`;
  const parts=[];
  for(const c of meal.categories){
    const it=selectedItem(p,d,c);
    if(it)parts.push(`${it.name}${foodAmount(it)?' '+foodAmount(it):''}`)
  }
  return parts.length?`${meal.label}: ${parts.join(', ')}`:`${meal.label}: non ancora compilato`
}
function siriSpecificMeal(p,d,id,label,missingText){
  const meal=p.meals.find(m=>m.id===id);
  if(!meal)return missingText;
  if(isFreeMeal(d.date,meal))return `${label}: pasto libero`;
  const parts=[];
  for(const c of meal.categories){
    const it=selectedItem(p,d,c);
    if(it)parts.push(`${it.name}${foodAmount(it)?' '+foodAmount(it):''}`)
  }
  return parts.length?`${label}: ${parts.join(', ')}`:`${label}: non ancora compilato`
}
function siriProfilePayload(p,date){
  const d=dayDoc(p.id,date);

  const breakfast=siriSpecificMeal(p,d,'breakfast','Colazione','Non hai colazione.');
  const morningSnack=siriSpecificMeal(p,d,'morning_snack','Spuntino','Non hai spuntino.');
  const lunch=siriSpecificMeal(p,d,'lunch','Pranzo','Non hai pranzo.');
  const afternoonSnack=siriSpecificMeal(p,d,'snack','Merenda','Non hai merenda.');
  const dinner=siriSpecificMeal(p,d,'dinner','Cena','Non hai cena.');

  // Ordine vocale fisso e naturale:
  // Colazione -> eventuale Spuntino -> Pranzo -> eventuale Merenda -> Cena.
  // I pasti che quel profilo non possiede NON vengono letti nel menu completo.
  const fullParts=p.meals.map(m=>mealSpeech(p,d,m));

  return{
    breakfast,
    morningSnack,
    lunch,
    afternoonSnack,
    dinner,
    full:`${p.displayName}. ${fullParts.join('. ')}`
  }
}
function scheduleSiriSync(){
  if(!householdDoc?.siriToken||!householdId||!Object.keys(profiles).length)return;
  clearTimeout(siriSyncTimer);
  siriSyncTimer=setTimeout(()=>syncSiriPublic().catch(e=>console.warn('Siri sync:',e)),450);
}
async function syncSiriPublic(){
  const token=householdDoc?.siriToken;
  if(!token||!householdId||!Object.keys(profiles).length)return;
  const date=isoToday(),payload={householdId,date,updatedAt:Date.now()};
  for(const p of Object.values(profiles)){
    const x=siriProfilePayload(p,date);
    payload[`${p.id}_breakfast`]=x.breakfast;
    payload[`${p.id}_lunch`]=x.lunch;

    // Campi chiari in italiano.
    payload[`${p.id}_spuntino`]=x.morningSnack;
    payload[`${p.id}_merenda`]=x.afternoonSnack;

    // Alias compatibili con eventuali Comandi Rapidi già creati.
    // "_snack" ora significa correttamente "spuntino del mattino".
    payload[`${p.id}_snack`]=x.morningSnack;
    payload[`${p.id}_morning_snack`]=x.morningSnack;
    payload[`${p.id}_afternoon_snack`]=x.afternoonSnack;

    payload[`${p.id}_dinner`]=x.dinner;
    payload[`${p.id}_full`]=x.full;
  }
  await setDoc(doc(db,'siriPublic',token),payload);
  renderSiriSettings()
}
function siriDataUrl(){
  const t=householdDoc?.siriToken;
  if(!t)return '';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(C.firebase.projectId)}/databases/(default)/documents/siriPublic/${encodeURIComponent(t)}`
}
function renderSiriSettings(){
  const box=$('siriSettings');if(!box||!member)return;
  const token=householdDoc?.siriToken;
  if(!token){
    box.innerHTML=`<p class="muted">Attiva una volta il collegamento per usare i menu di PianoCasa nei Comandi Rapidi e con Siri.</p><button id="enableSiriLink" class="primary">Attiva collegamento Siri</button>`;
    $('enableSiriLink').onclick=enableSiriLink;
    return
  }
  const own=member.profileId,partner=Object.values(profiles).find(p=>p.id!==own)?.id||'anna';
  box.innerHTML=`<div class="siriReady">✓ Collegamento Siri attivo</div>
    <p class="small muted">Il collegamento contiene una chiave casuale. Chi possiede l'URL può leggere soltanto il riepilogo giornaliero esposto per Siri e non può modificare i dati.</p>
    <div class="siriFields">
      <b>Campi per questo iPhone (${profiles[own]?.displayName||own})</b>
      <code>Colazione → ${own}_breakfast</code>
      <code>Spuntino → ${own}_spuntino</code>
      <code>Pranzo → ${own}_lunch</code>
      <code>Merenda → ${own}_merenda</code>
      <code>Cena → ${own}_dinner</code>
      <code>Menu PianoCasa → ${own}_full</code>
      <code>Menu partner → ${partner}_full</code>
    </div>
    <div class="actions">
      <button id="copySiriUrl">Copia URL dati Siri</button>
      <button id="syncSiriNow">Aggiorna ora</button>
      <button id="regenSiri" class="danger">Rigenera chiave</button>
    </div>
    <div id="siriMsg" class="msg"></div>`;
  $('copySiriUrl').onclick=async()=>{try{await navigator.clipboard.writeText(siriDataUrl());$('siriMsg').textContent='URL copiato.'}catch(e){$('siriMsg').textContent=siriDataUrl()}};
  $('syncSiriNow').onclick=async()=>{await syncSiriPublic();$('siriMsg').textContent='Menu Siri aggiornato.'};
  $('regenSiri').onclick=async()=>{
    if(!confirm('Rigenerare la chiave Siri? I vecchi Comandi Rapidi smetteranno di funzionare finché non sostituisci il loro URL.'))return;
    const old=householdDoc.siriToken,next=randomSiriToken();
    await updateDoc(doc(db,'households',householdId),{siriToken:next,siriUpdatedAt:Date.now()});
    try{await deleteDoc(doc(db,'siriPublic',old))}catch(e){}
  }
}
async function enableSiriLink(){
  const token=randomSiriToken();
  await updateDoc(doc(db,'households',householdId),{siriToken:token,siriUpdatedAt:Date.now()});
}

async function renderMember(){const s=await getDoc(doc(db,'households',householdId,'members',user.uid));member=s.data();$('memberInfo').innerHTML=`<b>${member.displayName}</b><div class="muted">${user.email}</div>`;$('notifyAt').value=member.notifyAt||'07:30';$('includePartner').checked=!!member.includePartnerMenu;renderInvite();renderSiriSettings()}
$('saveNotify').onclick=async()=>{await updateDoc(doc(db,'households',householdId,'members',user.uid),{notifyAt:$('notifyAt').value,includePartnerMenu:$('includePartner').checked});$('pushMsg').textContent='Impostazioni salvate.';renderMember()};
async function renderInvite(){const area=$('inviteArea');if(!member?.owner){area.innerHTML='<div class="muted">Sei collegata alla famiglia.</div>';return}const qs=await getDocs(query(collection(db,'invites'),where('householdId','==',householdId),where('profileId','==','anna')));let active=qs.docs.find(x=>!x.data().claimedBy);if(active){area.innerHTML=`Codice per Anna: <b>${active.id}</b>`;return}area.innerHTML='<button id="makeInvite">Genera codice per Anna</button>';$('makeInvite').onclick=async()=>{const code=Math.random().toString(36).slice(2,10).toUpperCase();await setDoc(doc(db,'invites',code),{householdId,profileId:'anna',displayName:'Anna',createdBy:user.uid,createdAt:Date.now(),claimedBy:null});renderInvite()}}
$('enablePush').onclick=async()=>{try{if(!('serviceWorker'in navigator)||!('PushManager'in window))throw new Error('Push non supportato. Su iPhone installa prima l’app nella schermata Home.');const reg=await navigator.serviceWorker.register('./sw.js');const perm=await Notification.requestPermission();if(perm!=='granted')throw new Error('Permesso notifiche non concesso.');const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlB64(C.vapidPublicKey)});const j=sub.toJSON(),id=idSafe(user.uid+'_'+j.endpoint);await setDoc(doc(db,'households',householdId,'pushSubscriptions',id),{uid:user.uid,profileId:member.profileId,endpoint:j.endpoint,keys:j.keys,createdAt:Date.now()});$('pushMsg').textContent='Notifiche attive su questo iPhone.'}catch(e){$('pushMsg').textContent=e.message}}
function urlB64(s){const pad='='.repeat((4-s.length%4)%4),b64=(s+pad).replace(/-/g,'+').replace(/_/g,'/'),raw=atob(b64),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
$('importSeed').onclick=async()=>{try{const f=$('seedFile').files[0];if(!f)throw new Error('Seleziona il file JSON privato.');const seed=JSON.parse(await f.text());const b=writeBatch(db);for(const p of seed.profiles)b.set(doc(db,'households',householdId,'profiles',p.id),{...p,startDate:p.startDate||isoToday(),endDate:p.endDate||addDays(isoToday(),13)});await b.commit();$('seedMsg').textContent='Diete importate nel cloud privato.'}catch(e){$('seedMsg').textContent=e.message}}
function renderRules(){const p=profiles[currentProfileId],box=$('rulesList');if(!p||!box)return;box.innerHTML='';for(const r of p.rules||[]){const d=document.createElement('div');d.className='rule';d.innerHTML=`<b>${r.label}</b><span class="muted">${r.disabledWhen?'bloccato quando '+r.disabledWhen:`massimo ${r.maxCount} ogni ${r.days} giorni`} · ${r.source||''}</span>`;box.appendChild(d)}for(const mn of p.minimums||[]){const d=document.createElement('div');d.className='rule';d.innerHTML=`<b>${mn.label}</b><span class="muted">obiettivo ${mn.minCount}${mn.targetMax?'–'+mn.targetMax:''} ogni ${mn.days} giorni</span>`;box.appendChild(d)}}
function handleMenuDeepLink(date){
  const d=date||new URL(location.href).searchParams.get('menu')||isoToday();
  todayLanding=false;menuOverlayDate=d;currentDate=d;
  const u=new URL(location.href);u.searchParams.set('menu',d);history.replaceState({},'',u);
  if(Object.keys(profiles).length)renderMenuOverlay(d);
}
if('serviceWorker'in navigator){
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.type==='OPEN_MENU')handleMenuDeepLink(e.data.date);
  });
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
window.addEventListener('pageshow',()=>{
  const d=new URL(location.href).searchParams.get('menu');if(d)handleMenuDeepLink(d);
});

// v17: editor delle diete e quantità di acquisto indipendenti dal piano.
function safeText(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function newDietId(){return 'custom_'+crypto.randomUUID()}
function dietNumber(v){const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||n<0)throw new Error('Inserisci un numero valido, maggiore o uguale a zero.');return n}
function renderDietEditor(){
  const select=$('dietProfile'),box=$('dietEditor');if(!select||!Object.keys(profiles).length)return;
  if(!dietDraft){dietPid=profiles[dietPid]?dietPid:currentProfileId;dietBase=structuredClone(profiles[dietPid]);dietDraft=structuredClone(dietBase)}
  select.innerHTML=Object.values(profiles).map(p=>`<option value="${safeText(p.id)}" ${p.id===dietPid?'selected':''}>${safeText(p.displayName)}</option>`).join('');
  select.onchange=()=>{if(dietDirty&&!confirm('Abbandonare le modifiche non salvate?')){select.value=dietPid;return}dietPid=select.value;dietDraft=null;dietDirty=false;renderDietEditor()};
  box.innerHTML=`<p class="small">Le modifiche aggiornano anche i menu già compilati e la spesa. Se elimini un alimento selezionato, dovrai scegliere un’alternativa. I limiti alimentari degli alimenti esistenti vengono mantenuti.</p><div class="grid2"><label>Obiettivo kcal<input id="dietTarget" type="number" min="1" value="${dietDraft.targetKcal||1700}"></label></div><div class="actions"><button id="dietExport">Esporta dieta</button><button id="dietPrint">Stampa / Salva PDF</button><button id="dietSave" class="primary">Salva dieta</button><button id="dietCancel">Annulla modifiche</button><button id="dietRestore">Ripristina salvataggio precedente</button></div><p id="dietStatus" role="status">${dietDirty?'Modifiche non salvate':''}</p><div id="dietMeals"></div><div class="actions"><select id="newMealType" aria-label="Pasto da aggiungere"><option value="breakfast">Colazione</option><option value="morning_snack">Spuntino</option><option value="lunch">Pranzo</option><option value="snack">Merenda</option><option value="dinner">Cena</option><option value="custom">Altro pasto</option></select><button id="dietAddMeal">+ Aggiungi pasto</button></div>`;
  $('dietTarget').oninput=e=>{dietDraft.targetKcal=Number(e.target.value);markDietDirty()};
  $('dietCancel').onclick=()=>{if(dietDirty&&!confirm('Annullare le modifiche non salvate?'))return;dietDraft=null;dietDirty=false;renderDietEditor()};
  $('dietSave').onclick=saveDietEditor;
  $('dietExport').onclick=()=>exportSelectedDiet(false);
  $('dietPrint').onclick=()=>exportSelectedDiet(true);
  $('dietRestore').onclick=async()=>{try{const s=await getDoc(doc(db,'households',householdId,'dietBackups',dietPid));if(!s.exists())throw new Error('Non ci sono salvataggi precedenti.');if(dietDirty&&!confirm('Sostituire le modifiche non salvate con il salvataggio precedente?'))return;dietDraft=s.data().profile;dietDirty=true;renderDietEditor();$('dietStatus').textContent='Versione precedente caricata: premi Salva dieta per applicarla.'}catch(e){alert(e.message)}};
  $('dietAddMeal').onclick=()=>{const kind=$('newMealType').value;if(kind!=='custom'&&dietDraft.meals.some(m=>m.id===kind)){alert('Questo pasto è già presente.');return}const label=kind==='custom'?prompt('Nome del pasto:'): $('newMealType').selectedOptions[0].textContent;if(!label?.trim())return;dietDraft.meals.push({id:kind==='custom'?newDietId():kind,label:cleanDietName(label),categories:[]});const order=['breakfast','morning_snack','lunch','snack','dinner'];dietDraft.meals.sort((a,b)=>(order.indexOf(a.id)<0?99:order.indexOf(a.id))-(order.indexOf(b.id)<0?99:order.indexOf(b.id)));dietDirty=true;renderDietEditor()};
  for(const [mi,m] of dietDraft.meals.entries()){
    const sec=document.createElement('section');sec.className='dietMeal';
    sec.innerHTML=`<div class="row"><h3>${safeText(m.label)}</h3><button class="danger removeMeal">Elimina pasto</button></div><div class="actions"><button class="renameMeal">Rinomina</button><button class="moveUp" ${mi===0?'disabled':''}>↑ Prima</button><button class="moveDown" ${mi===dietDraft.meals.length-1?'disabled':''}>↓ Dopo</button></div>${['lunch','dinner'].includes(m.id)?`<label class="switch"><input class="freeWeekend" type="checkbox" ${m.freeWeekend!==false?'checked':''}>Pasto libero ${m.id==='lunch'?'domenica a pranzo':'sabato a cena'}</label>`:''}<div class="dietCategories"></div><button class="addCat">+ Aggiungi sezione</button>`;
    sec.querySelector('.removeMeal').onclick=()=>{if(confirm(`Eliminare ${m.label} con tutte le sue alternative?`)){dietDraft.meals.splice(mi,1);dietDirty=true;renderDietEditor()}};
    sec.querySelector('.renameMeal').onclick=()=>{const v=prompt('Nome del pasto:',m.label);if(v?.trim()){m.label=cleanDietName(v);dietDirty=true;renderDietEditor()}};
    for(const [cls,delta] of [['moveUp',-1],['moveDown',1]])sec.querySelector('.'+cls).onclick=()=>{[dietDraft.meals[mi],dietDraft.meals[mi+delta]]=[dietDraft.meals[mi+delta],dietDraft.meals[mi]];dietDirty=true;renderDietEditor()};
    sec.querySelector('.freeWeekend')?.addEventListener('change',e=>{m.freeWeekend=e.target.checked;markDietDirty()});
    sec.querySelector('.addCat').onclick=()=>addDietCategory(m);
    for(const [ci,c] of m.categories.entries()){
      const cat=document.createElement('details');cat.className='dietCategory';cat.innerHTML=`<summary>${safeText(c.label)} <small>· ${c.items.length} alternative</small></summary><div class="actions"><button class="renameCat">Rinomina sezione</button><button class="danger removeCat">Elimina sezione</button></div><div class="dietItems"></div><button class="addItem">+ Aggiungi alimento</button>`;
      cat.querySelector('.renameCat').onclick=()=>{const v=prompt('Nome della sezione:',c.label);if(v?.trim()){c.label=cleanDietName(v);dietDirty=true;renderDietEditor()}};
      cat.querySelector('.removeCat').onclick=()=>{if(confirm(`Eliminare la sezione ${c.label}?`)){m.categories.splice(ci,1);dietDirty=true;renderDietEditor()}};
      const drawItems=()=>{const list=cat.querySelector('.dietItems');list.innerHTML='';for(const it of [...c.items].sort((a,b)=>a.name.localeCompare(b.name,'it'))){const row=document.createElement('div');row.className='dietItem';row.innerHTML=`<div><b>${safeText(it.name)}</b><small>${safeText(foodAmount(it))} · ${it.kcal||0} kcal</small></div><button>Modifica</button>`;row.querySelector('button').onclick=()=>editDietFood(c,it,drawItems);list.appendChild(row)}cat.querySelector('summary').innerHTML=`${safeText(c.label)} <small>· ${c.items.length} alternative</small>`};drawItems();
      cat.querySelector('.addItem').onclick=()=>editDietFood(c,null,drawItems);sec.querySelector('.dietCategories').appendChild(cat);
    }
    $('dietMeals').appendChild(sec);
  }
}
function cleanDietName(v){return v.trim().replace(/[<>]/g,'').slice(0,160)}
function markDietDirty(){dietDirty=true;$('dietStatus').textContent='Modifiche non salvate'}
function editorDialog(title,html){const dialog=document.createElement('dialog');dialog.className='editorDialog';dialog.innerHTML=`<form method="dialog"><h3>${safeText(title)}</h3>${html}<p class="dialogError" role="alert"></p><div class="actions"><button type="submit" class="primary">Salva</button><button type="button" class="dialogCancel">Annulla</button></div></form>`;document.body.appendChild(dialog);dialog.querySelector('.dialogCancel').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();dialog.showModal();return dialog}
function editDietFood(c,original,redraw){
  const it=structuredClone(original||{id:newDietId(),name:'',grams:100,kcal:0,department:'Altro',tags:[]});
  const dialog=editorDialog(original?'Modifica alimento':'Aggiungi alimento',`<label>Nome<input name="foodName" required maxlength="160" value="${safeText(it.name)}"></label><div class="grid2"><label>Quantità<input name="amount" type="number" required min="0.01" step="any" value="${it.grams??it.quantity??1}"></label><label>Unità<select name="unit"><option value="g">g</option><option value="pz" ${it.unit==='pz'?'selected':''}>pezzi</option><option value="ml" ${it.unit==='ml'?'selected':''}>ml</option></select></label><label>kcal della porzione<input name="kcal" type="number" required min="0" step="any" value="${it.kcal||0}"></label><label>Reparto<select name="department">${GENERAL_DEPTS.map(d=>`<option ${d===it.department?'selected':''}>${safeText(d)}</option>`).join('')}</select></label></div><p class="small">Se cambi solo la quantità, le kcal vengono proporzionate. Puoi correggerle dall’etichetta. Le kcal sono della porzione, non di 100 g.</p><fieldset><legend>Limiti alimentari applicabili</legend>${(dietDraft.rules||[]).map((r,i)=>`<label class="switch"><input type="checkbox" name="tag${i}" ${it.tags?.includes(r.tag)?'checked':''}>${safeText(r.label)}</label>`).join('')||'<small>Nessun limite configurato</small>'}</fieldset>${original?'<button type="button" class="danger removeFood">Elimina alimento</button>':''}`);
  const f=dialog.querySelector('form'),fields=f.elements;
  fields.amount.onchange=()=>{const old=it.grams??it.quantity??1;if(fields.unit.value===(it.grams!=null?'g':it.unit||'pz')&&old>0)fields.kcal.value=Math.round((it.kcal||0)*Number(fields.amount.value)/old)};
  dialog.querySelector('.removeFood')?.addEventListener('click',()=>{if(confirm(`Eliminare ${it.name}?`)){c.items=c.items.filter(x=>x!==original);markDietDirty();redraw();dialog.close()}});
  f.onsubmit=e=>{e.preventDefault();try{it.name=cleanDietName(fields.foodName.value);if(!it.name)throw new Error('Inserisci il nome.');const amount=dietNumber(fields.amount.value);if(!amount)throw new Error('La quantità deve essere maggiore di zero.');it.grams=fields.unit.value==='g'?amount:null;it.quantity=amount;it.unit=fields.unit.value;it.kcal=dietNumber(fields.kcal.value);it.department=fields.department.value;for(const [i,r] of (dietDraft.rules||[]).entries()){it.tags=(it.tags||[]).filter(t=>t!==r.tag);if(fields['tag'+i].checked)it.tags.push(r.tag)}if(original)c.items[c.items.indexOf(original)]=it;else c.items.push(it);markDietDirty();redraw();dialog.close()}catch(err){dialog.querySelector('.dialogError').textContent=err.message}};
}
async function saveDietEditor(){
  const button=$('dietSave');try{
    if(!dietDraft.meals.length)throw new Error('Aggiungi almeno un pasto.');
    if(!(dietDraft.targetKcal>0))throw new Error('Inserisci un obiettivo kcal maggiore di zero.');
    for(const m of dietDraft.meals){if(!m.categories.length)throw new Error(`Aggiungi una sezione a ${m.label}.`);for(const c of m.categories)if(!c.items.length)throw new Error(`Aggiungi almeno un alimento in ${m.label} / ${c.label}.`)}
    button.disabled=true;const pid=dietPid,next=structuredClone(dietDraft),base=structuredClone(dietBase);
    // Keep the existing tolerance around the new target.
    const delta=next.targetKcal-base.targetKcal;next.kcalLow=(base.kcalLow||base.targetKcal)+delta;next.kcalHigh=(base.kcalHigh||base.targetKcal)+delta;
    next.dietRevision=(base.dietRevision||0)+1;
    await runTransaction(db,async tx=>{const ref=doc(db,'households',householdId,'profiles',pid),snap=await tx.get(ref);if(!snap.exists()||dietFingerprint(normalizeProfile(snap.data()))!==dietFingerprint(base))throw new Error('La versione salvata della dieta è cambiata da quando hai aperto l’editor. Annota le modifiche, poi premi Annulla modifiche per caricare la versione aggiornata e riprova.');tx.set(doc(db,'households',householdId,'dietBackups',pid),{profile:snap.data(),savedAt:Date.now()});tx.set(ref,next)});
    profiles[pid]=next;dietDraft=null;dietDirty=false;renderAll();scheduleSiriSync();$('dietStatus').textContent='Dieta salvata e condivisa sui vostri dispositivi.';
  }catch(e){$('dietStatus').textContent='Salvataggio non riuscito: '+e.message}finally{button.disabled=false}
}
window.addEventListener('beforeunload',e=>{if(dietDirty){e.preventDefault();e.returnValue=''}});
function shoppingBasis(x){return JSON.stringify([x.grams??null,x.count??null,x.qty??null,x.unit??null])}
function shoppingAdjustment(x){const r=shopRange(),a=shopAdjustments[rangeCheckId(x,r)]||(isLegacyPeriod(r.periodId)?shopAdjustments[oldRangeCheckId(x,r)]:null);return a&&a.basis===shoppingBasis(x)?a:null}
function editShoppingQuantity(x){
  const r=shopRange(),cid=rangeCheckId(x,r),a=shoppingAdjustment(x),amount=a?.amount??(x.extra?x.qty:x.grams>0?x.grams:x.count),unit=a?.unit??(x.extra?x.unit:x.grams>0?'g':x.unit||'pz');
  const dialog=editorDialog('Quantità da acquistare',`<p><b>${safeText(x.name)}</b></p><p>Previsti: ${safeText(baseQty(x))}</p><div class="grid2"><label>Da comprare<input name="amount" required type="number" min="0" step="any" value="${Number(amount)||0}"></label><label>Unità<select name="unit">${[...new Set([unit,'g','kg','pz','confezioni','ml','L'])].filter(Boolean).map(u=>`<option value="${safeText(u)}" ${u===unit?'selected':''}>${safeText(u)}</option>`).join('')}</select></label></div><p class="small">Vale per ${safeText(shopRangeLabel(r))}. Non cambia la dieta o le porzioni. Se cambia il totale previsto, si torna automaticamente al calcolo della dieta.</p><button class="resetQuantity" type="button">Ripristina quantità prevista</button>`);
  const ref=doc(db,'households',householdId,'shopAdjustments',cid),f=dialog.querySelector('form');
  async function persist(reset){const buttons=[...dialog.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{if(reset){queueLocal('shopAdjustments',cid,{basis:'reset',periodId:r.periodId,updatedAt:Date.now()});shopAdjustments[cid]={basis:'reset',periodId:r.periodId}}else{const data={amount:dietNumber(f.elements.amount.value),unit:f.elements.unit.value,basis:shoppingBasis(x),key:x.key,periodId:r.periodId,rangeFrom:r.from,rangeTo:r.to,updatedAt:Date.now()};queueLocal('shopAdjustments',cid,data);shopAdjustments[cid]=data}renderShopping();dialog.close()}catch(e){dialog.querySelector('.dialogError').textContent='Salvataggio non riuscito: '+e.message;buttons.forEach(b=>b.disabled=false)}}
  f.onsubmit=e=>{e.preventDefault();persist(false)};dialog.querySelector('.resetQuantity').onclick=()=>persist(true);
}
function foodAmount(it){return it.grams!=null?`${it.grams} g`:it.quantity!=null?`${it.quantity} ${it.unit||'pz'}`:''}

// Firestore map key order is not meaningful. Array order (meals/items) is.
function dietFingerprint(value){
  if(Array.isArray(value))return '['+value.map(dietFingerprint).join(',')+']';
  if(value!==null&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+dietFingerprint(value[key])).join(',')+'}';
  return JSON.stringify(value);
}

// v18 — shared planning periods. A date belongs to at most one saved period.
function legacyPlanningPeriod(){const b=legacyPlanBounds();return{id:'legacy_'+b.from+'_'+b.to,from:b.from,to:b.to,legacy:true}}
function planningPeriods(){return householdDoc.planningPeriods?.length?householdDoc.planningPeriods:[legacyPlanningPeriod()]}
function activePlanningPeriod(){const periods=planningPeriods();return periods.find(p=>p.id===localPlanningPeriodId)||(todayLanding?periods.find(p=>isoToday()>=p.from&&isoToday()<=p.to):null)||periods.find(p=>p.id===householdDoc.activePlanningPeriodId)||periods.at(-1)}
function isLegacyPeriod(id=activePlanningPeriod().id){return planningPeriods().some(p=>p.id===id&&p.legacy)}
function applyPlanningPeriod(){
  if(!Object.keys(profiles).length)return;
  const period=activePlanningPeriod();if(lastPlanningPeriodId===period.id)return;
  localPlanningPeriodId=period.id;lastPlanningPeriodId=period.id;shopRangeMode='all';shopCustomStart='';shopCustomEnd='';alphaPeek=null;hideDone=false;
  $('hideChecked').textContent='Nascondi presi: NO';expandedCats.clear();scrollAfterRender=null;
  const today=isoToday();currentDate=todayLanding?today:(today>=period.from&&today<=period.to?today:period.from);
  if(!periodFormDirty){$('startDate').value=addDays(period.to,1);$('endDate').value=addDays(period.to,14)}
}
function renderPlanningPeriod(){
  if(!Object.keys(profiles).length)return;
  const active=activePlanningPeriod();$('planningPeriodSelect').innerHTML=[...planningPeriods()].sort((a,b)=>a.from.localeCompare(b.from)).map(p=>`<option value="${safeText(p.id)}" ${p.id===active.id?'selected':''}>${safeText(shopRangeLabel(p))}${p.legacy?' · precedente':''}</option>`).join('');
  $('planningPeriodSelect').disabled=periodWritePending;
  $('planningPeriodNote').textContent=active.legacy?'Crea il prossimo periodo per una nuova spesa separata.':'Periodi condivisi · il giorno visualizzato è indipendente su ciascun telefono';
}
function validPeriodDates(from,to){
  const valid=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(parseISO(s).getTime())&&addDays(s,0)===s;
  if(!valid(from)||!valid(to)||from>to)throw new Error('Controlla le date: la fine deve essere uguale o successiva all’inizio.');
  if(to>addDays(from,365))throw new Error('Il periodo può durare al massimo un anno.');
}
function appendPlanningPeriod(house,legacy,period){
  validPeriodDates(period.from,period.to);
  let list=house.planningPeriods?.length?structuredClone(house.planningPeriods):[];
  if(list.some(p=>period.from<=p.to&&period.to>=p.from))throw new Error('Le date si sovrappongono a un periodo salvato. Sceglilo dall’elenco oppure usa date successive.');
  // A legacy date filter was not a true period. Keep it only if disjoint;
  // existing date-keyed menus remain untouched, including outside these dates.
  if(!list.length&&(legacy.to<period.from||legacy.from>period.to))list.push(legacy);
  list.push(period);return list;
}
async function createPlanningPeriod(){
  if(periodWritePending)return;
  const from=$('startDate').value,to=$('endDate').value,button=$('savePeriod');
  try{
    validPeriodDates(from,to);const legacy=legacyPlanningPeriod(),period={id:'period_'+crypto.randomUUID(),from,to,createdAt:Date.now()};
    appendPlanningPeriod(householdDoc,legacy,period);periodWritePending=true;button.disabled=true;renderPlanningPeriod();
    let saved;
    await runTransaction(db,async tx=>{const ref=doc(db,'households',householdId),s=await tx.get(ref);if(!s.exists())throw new Error('Famiglia non trovata.');const house=s.data();const list=appendPlanningPeriod(house,legacy,period);saved={...house,planningPeriods:list,activePlanningPeriodId:period.id};tx.update(ref,{planningPeriods:list,activePlanningPeriodId:period.id})});
    todayLanding=false;localPlanningPeriodId=period.id;householdDoc=saved;periodFormDirty=false;lastPlanningPeriodId=null;renderAll();setCurrentDate(period.from);$('periodMessage').textContent='Nuovo periodo creato. La spesa è separata dalle precedenti.';$('planningPeriodDialog').close();window.scrollTo({top:0,behavior:'smooth'});
  }catch(e){$('periodMessage').textContent='Periodo non creato: '+e.message}finally{periodWritePending=false;button.disabled=false;renderPlanningPeriod()}
}
function activatePlanningPeriod(id){
  if(!planningPeriods().some(p=>p.id===id)){renderPlanningPeriod();return}
  todayLanding=false;localPlanningPeriodId=id;lastPlanningPeriodId=null;periodFormDirty=false;
  renderAll();
}

function extraInPeriod(extra,range=shopRange()){
  const r=typeof range==='string'?{...shopRange(),periodId:range}:range;
  if(!extra.periodId||extra.periodId!==r.periodId)return false;
  if(extra.rangeFrom&&extra.rangeTo)return extra.rangeFrom===r.from&&extra.rangeTo===r.to;
  // v18 extras without a subrange belong only to their complete saved period.
  const period=planningPeriods().find(p=>p.id===extra.periodId);
  return !!period&&r.from===period.from&&r.to===period.to;
}

// Counts are planned selections, not inferred package sizes or household stock.
function foodUsageUntil(date){
  const range=planBounds(),end=date<range.to?date:range.to,result={};
  if(end<range.from)return result;
  for(const p of Object.values(profiles))for(const d of days.filter(x=>x.profileId===p.id&&x.date>=range.from&&x.date<=end))for(const c of activeCats(p,d.date)){
    const it=selectedItem(p,d,c);if(!it)continue;const key=normalizeName(it.name);result[key]||={};result[key][p.id]=(result[key][p.id]||0)+1;
  }return result;
}
function foodUsageMarkup(item,usage){
  const counts=usage[normalizeName(item.name)]||{};
  return `<span class="foodUsage" aria-label="Scelte nel periodo fino al giorno visualizzato">${Object.values(profiles).sort((a,b)=>a.displayName.localeCompare(b.displayName,'it')).map(p=>`<span><span>${safeText(p.id==='vincenzo'?'Vinc.':p.displayName)}</span><b>${counts[p.id]||0}×</b></span>`).join('')}</span>`;
}
function tagsForProfile(item,source,target){
  const tags=new Set(item.tags||[]);
  for(const rule of target.rules||[]){if((source.rules||[]).some(r=>normalizeName(r.label)===normalizeName(rule.label)&&item.tags?.includes(r.tag)))tags.add(rule.tag)}
  return [...tags];
}
function oneOffChoice(source,sourceProfile,target,amount){
  const it=structuredClone(source),old=Number(source.grams??source.quantity??1);
  it.id='once_'+crypto.randomUUID();it.tags=tagsForProfile(source,sourceProfile,target);
  if(source.grams!=null)it.grams=amount;else{it.grams=null;it.quantity=amount;it.unit=source.unit||'pz'}
  if(source.grams!=null&&it.quantity!=null)it.quantity=amount;
  it.kcal=old>0?Math.round((Number(source.kcal)||0)*amount/old):Number(source.kcal)||0;
  it.oneOff=true;it.sourceProfileId=sourceProfile.id;return it;
}
function choosePartnerOnce(p,c,date,pick){
  if(!pick?.item)return;
  const source=structuredClone(pick.item),unit=source.grams!=null?'g':source.unit||'pz',amount=source.grams??source.quantity??1;
  const dialog=editorDialog('Scelta solo per questo giorno',`<p><b>${safeText(source.name)}</b></p><p>${safeText(p.displayName)} · ${safeText(fmt(date,true))} · ${safeText(c.label)}</p><label>La tua quantità (${safeText(unit)})<input name="amount" type="number" required min="0.01" step="any" value="${amount}"></label><p class="small">Partiamo dalla quantità di ${safeText(pick.partner.displayName)}: puoi cambiarla. Non viene aggiunto alle alternative della dieta. La scelta entra nel menu e nella spesa di questo giorno e non viene ripetuta copiando il menu.</p><p class="oneOffLimit small"></p><label class="switch oneOffConsent hidden"><input name="acceptLimit" type="checkbox">Confermo l’eccezione al limite di frequenza per questa scelta.</label>`);
  const form=dialog.querySelector('form'),warning=dialog.querySelector('.oneOffLimit'),consent=dialog.querySelector('.oneOffConsent');
  const mapped=oneOffChoice(source,pick.partner,p,amount);
  const hard=(p.rules||[]).find(r=>r.disabledWhen&&p.conditions?.[r.disabledWhen]&&mapped.tags?.includes(r.tag));
  const reason=itemLimitReason(p,date,c.id,mapped);if(reason)warning.textContent=reason;
  if(hard){dialog.querySelector('button[type=submit]').disabled=true;warning.textContent=hard.label+': alimento non disponibile per questo profilo.';return}
  if(reason)consent.classList.remove('hidden');
  form.onsubmit=async e=>{e.preventDefault();const button=dialog.querySelector('button[type=submit]');try{
    const n=dietNumber(form.elements.amount.value);if(n<=0)throw new Error('La quantità deve essere maggiore di zero.');
    const current=profiles[p.id],category=allCats(current).find(x=>x.id===c.id);if(!category)throw new Error('Questa sezione non è più presente nella dieta.');
    const it=oneOffChoice(source,pick.partner,current,n),blocked=(current.rules||[]).find(r=>r.disabledWhen&&current.conditions?.[r.disabledWhen]&&it.tags?.includes(r.tag));
    if(blocked)throw new Error(blocked.label+': alimento non disponibile per questo profilo.');
    const limit=itemLimitReason(current,date,c.id,it);if(limit&&!form.elements.acceptLimit.checked){warning.textContent=limit;consent.classList.remove('hidden');throw new Error('Conferma l’eccezione al limite oppure annulla.');}
    const next=structuredClone(dayDoc(current.id,date));next.selections||={};next.oneOffs||={};next.selections[c.id]=it.id;next.oneOffs[c.id]=it;
    button.disabled=true;expandedCats.delete(c.id);await saveDay(current.id,date,next);dialog.close();
  }catch(err){dialog.querySelector('.dialogError').textContent=err.message;button.disabled=false}};
}

function dietCategoryTemplates(){
  const result=[],ordered=[dietDraft,...Object.values(profiles).filter(p=>p.id!==dietDraft.id)];
  for(const p of ordered)for(const m of p.meals||[])for(const c of m.categories||[])if(c.items?.length)result.push({profile:p,meal:m,category:c});
  return result;
}
function cloneDietCategory(template,target){
  const copy=structuredClone(template.category);copy.id=newDietId();
  copy.items=copy.items.map(item=>({...item,id:newDietId(),tags:tagsForProfile(item,template.profile,target)}));return copy;
}
function addDietCategory(meal){
  const templates=dietCategoryTemplates();
  const dialog=editorDialog('Aggiungi sezione',`<label>Copia una sezione esistente<select name="template">${templates.map((t,i)=>`<option value="${i}">${safeText(t.profile.displayName)} · ${safeText(t.meal.label)} · ${safeText(t.category.label)} (${t.category.items.length} alimenti)</option>`).join('')}</select></label><p class="small">Copiamo tutte le alternative con quantità, kcal e gruppi dei limiti. Se scegli una sezione dell’altro profilo, controlla le quantità prima di salvare la dieta.</p><div class="templatePreview"></div><button type="button" class="manualCategory">Crea una sezione vuota manualmente</button><label class="manualCategoryName hidden">Nome della nuova sezione<input name="categoryName" maxlength="160" placeholder="Es. Frutta"></label>`);
  let manual=false;const form=dialog.querySelector('form'),preview=dialog.querySelector('.templatePreview'),select=form.elements.template;
  const draw=()=>{const t=templates[Number(select.value)];preview.innerHTML=t?`<b>${safeText(t.category.label)}</b><ul>${t.category.items.map(it=>`<li>${safeText(it.name)} · ${safeText(foodAmount(it))}</li>`).join('')}</ul>`:'Nessuna sezione da copiare. Puoi crearne una vuota.'};draw();select.onchange=draw;
  dialog.querySelector('.manualCategory').onclick=()=>{manual=!manual;select.disabled=manual;preview.classList.toggle('hidden',manual);dialog.querySelector('.manualCategoryName').classList.toggle('hidden',!manual);form.elements.categoryName.required=manual;dialog.querySelector('.manualCategory').textContent=manual?'Torna alle sezioni esistenti':'Crea una sezione vuota manualmente';if(manual)form.elements.categoryName.focus()};
  form.onsubmit=e=>{e.preventDefault();try{let category;if(manual){const label=cleanDietName(form.elements.categoryName.value);if(!label)throw new Error('Inserisci un nome per la sezione.');category={id:newDietId(),label,items:[]}}else{const template=templates[Number(select.value)];if(!template)throw new Error('Scegli una sezione oppure creala manualmente.');category=cloneDietCategory(template,dietDraft)}meal.categories.push(category);dietDirty=true;renderDietEditor();dialog.close()}catch(err){dialog.querySelector('.dialogError').textContent=err.message}};
}

function openPlanningPeriodDialog(){
  const period=activePlanningPeriod();$('startDate').value=addDays(period.to,1);$('endDate').value=addDays(period.to,14);
  $('periodMessage').textContent='';periodFormDirty=true;$('planningPeriodDialog').showModal();
}
function openExtraModal(){
  extraTargetRange=structuredClone(shopRange());$('extraPeriodLabel').textContent='Solo per questa spesa: '+shopRangeLabel(extraTargetRange);
  $('extraName').value='';$('extraQty').value='1';$('extraUnit').value='pz';$('extraError').textContent='';extraStoreContext=selectedShopStore();extraDepartmentManual=false;refreshExtraDepartment();$('modal').classList.remove('hidden');$('extraName').focus();
}
async function saveExtraForPeriod(){
  const button=$('saveExtra');
  try{
    const name=cleanDietName($('extraName').value);if(!name)throw new Error('Inserisci il nome dell’extra.');
    const range=structuredClone(extraTargetRange);if(!range?.periodId)throw new Error('Riapri Aggiungi EXTRA nel periodo desiderato.');
    const amount=dietNumber($('extraQty').value);if(amount<=0)throw new Error('Inserisci una quantità maggiore di zero.');
    button.disabled=true;const id=crypto.randomUUID(),tosano=extraStoreContext===TOSANO_STORE_ID,v=$('extraDept').value;
    const department=tosano?correctGeneralDepartment({name,department:'Altro'}):v;
    const data={name,qty:amount,unit:cleanDietName($('extraUnit').value)||'pz',department,storeId:extraStoreContext,aisle:tosano?(v||null):null,createdAt:Date.now(),updatedAt:Date.now(),periodId:range.periodId,rangeFrom:range.from,rangeTo:range.to};
    queueLocal('extras',id,data);extras.push({id,...data});
    if(extraDepartmentManual){const mid=tosano?mappingDocId(name):generalMappingId(name),mapping={storeId:extraStoreContext,name,...(tosano?{aisle:v||null}:{department:v}),updatedAt:Date.now()};queueLocal('storeMappings',mid,mapping);storeMappings[mid]=mapping}
    renderShopping();
    $('modal').classList.add('hidden');extraTargetRange=null;
  }catch(e){$('extraError').textContent='Extra non salvato: '+e.message}finally{button.disabled=false}
}

// v19: offline outbox, independent emergency list, optional savings workspace.
let offlineFlushing=false,savingsStarted=false,snapshotTimer;const snapshotLoaded=new Set();
function queueLocal(kind,id,data){PCOffline.queue(user.uid,householdId,kind,id,data);flushOffline()}
async function flushOffline(){
 if(offlineFlushing||!user||!householdId||!navigator.onLine)return;
 offlineFlushing=true;try{for(const q of PCOffline.pending().filter(q=>q.uid===user.uid&&q.hid===householdId)){
 const ref=doc(db,'households',householdId,q.kind,q.id);
 const applied=await runTransaction(db,async tx=>{const current=await tx.get(ref);if(!current.exists()||(current.data().updatedAt||0)<=q.data.updatedAt){tx.set(ref,q.data);return q.data}return current.data()});
 PCOffline.ack(q.token);const latest=PCOffline.pending().find(n=>n.uid===q.uid&&n.hid===q.hid&&n.kind===q.kind&&n.id===q.id)?.data||applied;if(q.kind==='checks')checks[q.id]=latest;if(q.kind==='storeMappings')storeMappings[q.id]=latest;if(q.kind==='shopAdjustments')shopAdjustments[q.id]=latest;

 }}catch(e){$('offlineStatus').textContent='Modifiche salvate sul telefono, sincronizzazione da riprovare: '+e.message}finally{offlineFlushing=false;renderShopping()}
}
setInterval(()=>{if(PCOffline.pending().length)flushOffline()},30000);
window.addEventListener('online',flushOffline);
window.addEventListener('focus',flushOffline);
function shoppingExport(){const r=shopRange();return {range:r,items:allShopItems(r).map(x=>({key:x.key,name:x.name,quantity:qty(x),amount:shoppingAdjustment(x)?.amount??(x.extra?Number(x.qty):x.grams??x.count),unit:shoppingAdjustment(x)?.unit??(x.grams!=null?'g':x.unit||'pz'),basis:shoppingBasis(x),checked:itemChecked(x,r),checkId:rangeCheckId(x,r),department:x.department,aisle:inferTosanoAisle(x),pieces:approxPieces(x),servings:servingsText(x)}))}}
function cacheShoppingSnapshot(){
 clearTimeout(snapshotTimer);snapshotTimer=setTimeout(()=>{if(!user||!householdId||!Object.keys(profiles).length||snapshotLoaded.size<7)return;try{
 const payload=shoppingExport();PCOffline.write('pc19_snapshot',{...payload,offers:window.PCSavings?.offlineOffers(payload)||null,budget:currentBudget(),uid:user.uid,hid:householdId,at:Date.now(),aisles:TOSANO_AISLES,mappingIds:Object.fromEntries(payload.items.map(x=>[x.key,mappingDocId(x.name)]))});
 $('offlineStatus').textContent=`Lista salvata sul telefono · ${PCOffline.pending().filter(q=>q.uid===user.uid).length} modifiche da sincronizzare`;
 }catch(e){$('offlineStatus').textContent='Copia offline NON salvata: memoria locale non disponibile.'}},150)
}
function startSavings(){if(savingsStarted)return;savingsStarted=true;
 window.PCSavings.init({getList:shoppingExport,changed:()=>{renderShopBudget();cacheShoppingSnapshot()},getUser:()=>({uid:user.uid,hid:householdId}),check:(key,done)=>{const x=allShopItems().find(x=>x.key===key);if(x)checkShopItem(x,done)},listen:cb=>{listeners.push(onSnapshot(collection(db,'households',householdId,'savings'),s=>cb(s.docs.map(d=>({id:d.id,...d.data()}))),e=>window.PCSavings.message(e.message)))},save:(id,data)=>queueLocal('savings',id,{...data,updatedAt:Date.now()}),addExtra:(name,amount,unit)=>{const r=shopRange(),id=crypto.randomUUID();const data={name,qty:amount,unit,department:'Altro',periodId:r.periodId,rangeFrom:r.from,rangeTo:r.to,createdAt:Date.now(),updatedAt:Date.now()};queueLocal('extras',id,data);extras.push({id,...data});renderShopping();return 'extra:'+id},pending:()=>PCOffline.pending().filter(q=>q.uid===user.uid&&q.hid===householdId&&q.kind==='savings')});
}

// Return explicitly to the real current day without changing the shared period.
function openActualToday(force=false){if(!force&&(new URL(location.href).searchParams.has('menu')||document.querySelector('dialog[open]')))return;todayLanding=true;localPlanningPeriodId=null;lastPlanningPeriodId=null;currentDate=isoToday();menuOverlayDate=null;closeMenuOverlay();tab('today');renderAll()}
// A new launch starts on today. Resuming an existing session preserves deliberate navigation.
function resumeMenu(){if(householdId&&todayLanding&&currentDate!==isoToday())openActualToday()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeMenu()});
window.addEventListener('pageshow',e=>{if(e.persisted)resumeMenu()});

// v19.2 — export only the selected saved diet, never the other family profile.
function selectedDietForExport(){
  if(dietDirty)throw new Error('Hai modifiche non salvate. Premi Salva dieta oppure Annulla modifiche prima di esportare.');
  const p=profiles[dietPid];if(!p)throw new Error('Seleziona un profilo nella sezione Diete.');
  return structuredClone(p);
}
function printableDiet(p){
  const t=safeText,amount=it=>it.grams!=null?`${it.grams} g`:it.quantity!=null?`${it.quantity} ${it.unit||'pz'}`:'Quantità non specificata';
  const rule=r=>[r.label,r.maxCount!=null?`Massimo ${r.maxCount} ogni ${r.days||7} giorni`:'',r.disabledWhen?`Non disponibile quando è attiva la condizione: ${r.disabledWhen}`:''].filter(Boolean).join(' · ');
  const meals=(p.meals||[]).map(m=>`<section><h2>${t(m.label||m.id)}</h2>${m.freeWeekend!==false&&['lunch','dinner'].includes(m.id)?`<p class="note">Pasto libero: ${m.id==='lunch'?'domenica a pranzo':'sabato a cena'}.</p>`:''}${(m.categories||[]).map(c=>`<h3>${t(c.label||c.id)}</h3><p class="note">Alternative della sezione: scegli un alimento.</p><table><thead><tr><th>Alimento</th><th>Quantità</th><th>kcal</th></tr></thead><tbody>${(c.items||[]).map(it=>`<tr><td>${t(it.name)}${(p.rules||[]).filter(r=>(it.tags||[]).includes(r.tag)).map(r=>`<small>${t(rule(r))}</small>`).join('')}</td><td>${t(amount(it))}</td><td>${it.kcal==null?'—':t(it.kcal)}</td></tr>`).join('')}</tbody></table>`).join('')}</section>`).join('');
  const supp=(p.supplements||[]).map(x=>`<li>${t(x.name)}: ${t(x.qtyPerDay??'')} ${t(x.unit||'')} al giorno${x.notes?' · '+t(x.notes):''}</li>`).join('');
  const rules=(p.rules||[]).map(r=>`<li>${t(rule(r))}</li>`).join('');
  const minimums=(p.minimums||[]).map(r=>`<li>${t(r.label)}: minimo ${t(r.minCount)}${r.targetMax!=null?' - '+t(r.targetMax):''} ogni ${t(r.days||7)} giorni</li>`).join('');
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dieta ${t(p.displayName||p.id)}</title><style>@page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:14px/1.45 system-ui,sans-serif;color:#203833;max-width:850px;margin:24px auto;padding:0 16px}h1{color:#0f766e;font-size:28px}h2{border-bottom:2px solid #0f766e;margin-top:28px;padding-bottom:6px}h3{margin-bottom:4px}h2,h3{break-after:avoid}table{width:100%;border-collapse:collapse;margin-bottom:18px;table-layout:fixed}th,td{padding:8px;text-align:left;vertical-align:top;border-bottom:1px solid #cbd5d1;overflow-wrap:anywhere}th{background:#edf5f2}th:first-child{width:65%}th:last-child{width:12%}tr{break-inside:avoid}thead{display:table-header-group}small{display:block;font-size:11px;color:#55665f}.note{font-size:12px;color:#55665f}button{padding:12px;background:#0f766e;color:white;border:0;border-radius:8px;font:inherit}@media print{.controls{display:none}body{margin:0;padding:0;font-size:11pt}}</style></head><body><div class="controls"><button onclick="window.print()">Stampa / Salva PDF</button><p>Puoi stampare o salvare il documento in PDF dal menu di stampa del dispositivo.</p></div><h1>Dieta di ${t(p.displayName||p.id)}</h1><p class="note">PianoCasa · dati salvati · esportazione ${t(new Date().toLocaleDateString('it-IT'))}</p>${p.targetKcal!=null?`<p>Obiettivo giornaliero: ${t(p.targetKcal)} kcal</p>`:''}${meals}${supp?'<h2>Integratori</h2><ul>'+supp+'</ul>':''}${rules?'<h2>Limiti configurati</h2><ul>'+rules+'</ul>':''}${minimums?'<h2>Frequenze minime</h2><ul>'+minimums+'</ul>':''}${p.notes?'<h2>Note</h2><p>'+t(p.notes)+'</p>':''}<p class="note">Quantità e alternative riportate dalla dieta salvata, senza ricalcoli. Le kcal sono quelle registrate per la porzione.</p></body></html>`;
}
function exportSelectedDiet(print){
  try{
    const p=selectedDietForExport();
    if(print){const win=window.open('','_blank');if(!win)throw new Error('Il browser ha bloccato la nuova scheda. Consenti le finestre a PianoCasa e riprova, oppure usa Esporta dieta.');win.document.open();win.document.write(printableDiet(p));win.document.close();return;}
    const payload={schema:'pianocasa-diet-export-v1',exportedAt:new Date().toISOString(),profiles:[p]};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`PianoCasa_dieta_${String(p.displayName||p.id||'profilo').replace(/[^a-zA-Z0-9_-]/g,'_')}_${isoToday()}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    $('dietStatus').textContent='Dieta esportata. Allega qui in chat il file JSON scaricato per ricevere il PDF.';
  }catch(e){$('dietStatus').textContent=e.message;}
}

// v19.3 — email recovery uses Firebase's hosted reset flow and preserves the account.
let passwordResetPending=false;
async function resetLoginPassword(){
  if(passwordResetPending)return;
  const input=$('email'),button=$('resetPasswordBtn'),msg=$('authMsg'),email=input.value.trim();
  if(!email||!input.checkValidity()){msg.textContent='Inserisci nel campo Email l’indirizzo usato per accedere a PianoCasa.';input.focus();return}
  if(!auth){msg.textContent='Accesso non ancora pronto. Ricarica la pagina con internet e riprova.';return}
  if(!navigator.onLine){msg.textContent='Per recuperare la password serve una connessione a internet.';return}
  passwordResetPending=true;button.disabled=true;msg.textContent='Invio della richiesta…';
  const success='Se questo indirizzo è associato a un account, riceverai un’email per scegliere una nuova password. Controlla anche Spam. Poi torna qui e accedi con la nuova password.';
  try{auth.languageCode='it';await sendPasswordResetEmail(auth,email);msg.textContent=success}
  catch(e){msg.textContent=e.code==='auth/user-not-found'?success:e.code==='auth/too-many-requests'?'Troppe richieste. Attendi qualche minuto e riprova.':e.code==='auth/network-request-failed'?'Connessione non disponibile. Riprova quando hai internet.':e.code==='auth/invalid-email'?'Controlla l’indirizzo email inserito.':'Richiesta non riuscita. Riprova più tardi. ('+(e.code||'errore')+')'}
  finally{passwordResetPending=false;button.disabled=false}
}
$('resetPasswordBtn').onclick=resetLoginPassword;

// v19.4 — supermarket-aware extras, stable shopping budgets and complete-period copy.
function refreshExtraDepartment(){
  const sel=$('extraDept'),name=$('extraName').value,tosano=extraStoreContext===TOSANO_STORE_ID;
  if(extraDepartmentManual)return;
  const x={name,department:correctGeneralDepartment({name,department:'Altro'})};
  sel.innerHTML=tosano?'<option value="">Da assegnare</option>'+TOSANO_AISLES.map(a=>`<option value="${a[0]}">${safeText(aisleLabel(a[0]))}</option>`).join(''):GENERAL_DEPTS.map(d=>`<option value="${safeText(d)}">${safeText(d)}</option>`).join('');
  sel.value=tosano?(inferTosanoAisle(x)||''):x.department;
  $('extraDeptHint').textContent=(tosano?'Iper Tosano · Pradamano':'Reparti generali')+' · reparto suggerito dal nome. Puoi cambiarlo: la scelta sarà ricordata.';
}
$('extraName').addEventListener('input',()=>{extraDepartmentManual=false;refreshExtraDepartment()});
$('extraDept').addEventListener('change',()=>{extraDepartmentManual=true;$('extraDeptHint').textContent='Reparto scelto da te. Sarà ricordato per questo prodotto.'});

let budgetCache=null;
const budgetEuro=c=>(c/100).toLocaleString('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0});
function budgetScope(){const r=shopRange();return {id:'budget_'+idSafe(JSON.stringify([r.periodId,r.from,r.to,selectedShopStore()])),range:r,store:selectedShopStore()}}
function currentBudget(){
  const scope=budgetScope(),records=window.PCSavings?.budgetRecords()||[],lock=records.find(r=>r.id===scope.id&&r.type==='budgetLock');
  if(lock?.locked&&lock.snapshot)return {...lock.snapshot,locked:true,at:lock.at,scope};
  const list=shoppingExport(),offers=window.PCSavings?.offlineOffers(list)||null;
  const prices=records.filter(r=>['receipt','budgetPrice'].includes(r.type));
  const signature=JSON.stringify([scope.id,list.items.map(x=>[x.key,x.name,x.amount,x.unit,x.department]),prices,offers,isoToday()]);
  if(budgetCache?.signature===signature)return {...budgetCache.result,locked:false,scope};
  const result=PCShopping.estimate(list.items,{records:prices,store:scope.store,offers,today:isoToday()});
  budgetCache={signature,result};return {...result,locked:false,scope};
}
function budgetTitle(b){return `${b.locked?'🔒 ':''}${b.covered<b.count?'Subtotale stimato':'Totale stimato'} ≈ ${budgetEuro(b.totalCents)}`}
function renderShopBudget(){
  if(!householdId||!Object.keys(profiles).length)return;
  const b=currentBudget(),text=b.count?budgetTitle(b):'Stima: lista vuota';
  for(const id of ['shopBudgetTotal','shopModeBudget']){const el=$(id);if(el){el.textContent=text;el.disabled=!b.count;el.setAttribute('aria-pressed',String(b.locked));el.title=b.locked?'Tocca per sbloccare e ricalcolare':'Tocca per bloccare il totale';}}
  const missing=b.count-b.covered,indicative=b.lines.filter(l=>l.price?.kind==='indicative').length;
  $('shopBudgetNote').textContent=`${b.covered}/${b.count} voci stimate${missing?` · ${missing} senza prezzo, escluse dall’importo`:''}. ${indicative?'Include valori orientativi impostati nell’app, modificabili nei dettagli. ':''}${b.locked?'Totale bloccato: anche eliminazioni e variazioni di quantità non lo cambiano. Tocca l’importo per sbloccarlo.':'Tocca l’importo per bloccarlo. Inizia spesa lo blocca automaticamente. Le spunte non cambiano il totale.'}`;
}
function setBudgetLock(locked){
  const b=currentBudget();if(b.locked===locked||!b.count)return;
  const {scope,...snapshot}=b;delete snapshot.locked;
  window.PCSavings.saveBudget({type:'budgetLock',locked,range:scope.range,store:scope.store,at:Date.now(),snapshot:locked?snapshot:null,updatedAt:Date.now()},scope.id);
  renderShopBudget();cacheShoppingSnapshot();
}
function toggleBudgetLock(){try{const b=currentBudget();if(b.locked&&!confirm('Sbloccare il totale e ricalcolarlo sulla lista attuale?'))return;setBudgetLock(!b.locked)}catch(e){alert('Totale non salvato: '+e.message)}}
$('shopBudgetTotal').onclick=toggleBudgetLock;$('shopModeBudget').onclick=toggleBudgetLock;
$('shopBudgetDetails').onclick=()=>{
  const b=currentBudget(),scope=b.scope;
  const dialog=document.createElement('dialog');dialog.className='editorDialog budgetDialog';
  dialog.innerHTML=`<h3>${safeText(budgetTitle(b))}</h3><p class="small">${b.locked?'Questa è la fotografia della lista al momento del blocco. Sblocca il totale per modificare i prezzi.':'I valori orientativi sono ipotesi di budget, non prezzi verificati del supermercato. Puoi impostare il costo per la quantità mostrata. Le confezioni e le offerte reali possono cambiare il conto.'}</p><div class="budgetLines"></div><p class="small">Gli scontrini sono riferimenti storici. Le righe senza un prezzo utilizzabile restano escluse. La stima riguarda la lista compilata e non i pasti ancora vuoti.</p><button class="closeBudget">Chiudi</button>`;
  dialog.querySelector('.closeBudget').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();
  for(const line of b.lines){const row=document.createElement('div');row.className='budgetLine';
    row.innerHTML=`<b>${safeText(line.name)}</b><small>${safeText(line.amount+' '+line.unit)} · ${safeText(line.price?.source||'Prezzo mancante')}</small><div class="actions"><span>${line.price?budgetEuro(line.price.cents):'—'}</span><button ${b.locked?'disabled':''}>Imposta prezzo</button></div>`;
    row.querySelector('button').onclick=()=>{const value=prompt(`Costo totale in euro per ${line.amount} ${line.unit} di ${line.name}. Lascia vuoto per tornare alla stima automatica.`,line.price?(line.price.cents/100).toFixed(2):'');if(value===null)return;
      try{const id='budgetprice_'+idSafe(JSON.stringify([scope.store,normalizeName(line.name),PCShopping.quantity(line.amount,line.unit)?.unit]));
        if(!value.trim())window.PCSavings.saveBudget({type:'budgetPrice',deleted:true,updatedAt:Date.now()},id);
        else{const cents=Math.round(dietNumber(value)*100);if(cents<0||!Number.isSafeInteger(cents)||!(line.amount>0))throw Error('Inserisci un prezzo valido e una quantità maggiore di zero.');window.PCSavings.saveBudget({type:'budgetPrice',name:line.name,store:scope.store,amount:line.amount,unit:line.unit,cents,updatedAt:Date.now()},id)}
        dialog.close();$('shopBudgetDetails').click();
      }catch(e){alert(e.message)}
    };dialog.querySelector('.budgetLines').append(row);
  }
  document.body.append(dialog);dialog.showModal();
};

let periodCopyBusy=false;
function renderPeriodCopyControls(){
  if(periodCopyBusy)return;
  const list=[...planningPeriods()].sort((a,b)=>a.from.localeCompare(b.from)),active=activePlanningPeriod().id;
  for(const [id,fallback] of [['historyPeriodSource',list.filter(p=>p.id!==active).at(-1)?.id],['historyPeriodTarget',active]]){
    const sel=$(id),prev=sel.value;sel.innerHTML=list.map(p=>`<option value="${safeText(p.id)}">${safeText(shopRangeLabel(p))}</option>`).join('');sel.value=list.some(p=>p.id===prev)?prev:(fallback||list[0]?.id||'');
  }
  renderPeriodCopyPreview();
}
function periodCopySelection(){const list=planningPeriods();return {source:list.find(p=>p.id===$('historyPeriodSource').value),target:list.find(p=>p.id===$('historyPeriodTarget').value)}}
function renderPeriodCopyPreview(){
  const {source,target}=periodCopySelection(),note=$('historyPeriodPreview');
  if(!source||!target||source.id===target.id){note.textContent='Scegli due periodi diversi; puoi creare quello nuovo dalla barra in alto.';$('copyHistoryPeriod').disabled=true;return}
  const a=datesBetween(source.from,source.to).length,b=datesBetween(target.from,target.to).length,n=Math.min(a,b);
  note.textContent=`Copia giorno per giorno: ${n} giorni per profilo.${a>b?' L’origine è più lunga: gli ultimi '+(a-b)+' giorni non saranno copiati.':b>a?' La destinazione è più lunga: gli ultimi '+(b-a)+' giorni resteranno invariati.':''} I giorni senza menu nell’origine vengono saltati. ${$('historyPeriodOverwrite').checked?'I menu esistenti nelle date copiate saranno sostituiti.':'I giorni già compilati nella destinazione vengono conservati.'}`;
  $('copyHistoryPeriod').disabled=periodCopyBusy;
}
for(const id of ['historyPeriodSource','historyPeriodTarget','historyPeriodOverwrite'])$(id).onchange=renderPeriodCopyPreview;
function hasDayContent(d){return Object.keys(d?.selections||{}).length>0||Object.keys(d?.oneOffs||{}).length>0||Object.values(d?.consumed||{}).some(Boolean)}
async function copyCompletePeriod(){
  if(periodCopyBusy)return;
  const msg=$('historyPeriodMessage');let copied=0,skipped=0;
  try{
    if(!navigator.onLine)throw Error('Per copiare un periodo serve internet.');
    const {source,target}=periodCopySelection(),pairs=PCShopping.periodPairs(source,target,addDays),mode=$('historyProfile').value,ids=mode==='all'?Object.keys(profiles):[mode],overwrite=$('historyPeriodOverwrite').checked;
    if(!pairs.length||!ids.length)throw Error('Nessun giorno da copiare.');
    if(!confirm(`Copiare ${pairs.length} giorni per ${mode==='all'?'entrambi':profiles[mode]?.displayName}, dal periodo ${shopRangeLabel(source)} al periodo ${shopRangeLabel(target)}? ${overwrite?'I giorni già compilati saranno sostituiti.':'I giorni già compilati saranno conservati.'}`))return;
    periodCopyBusy=true;for(const id of ['copyHistoryPeriod','historyPeriodSource','historyPeriodTarget','historyProfile','historyPeriodOverwrite'])$(id).disabled=true;
    const tasks=ids.flatMap(pid=>pairs.map(([src,dst])=>({pid,src,dst})));
    for(let i=0;i<tasks.length;i+=100){
      msg.textContent=`Copia in corso… ${copied} menu copiati.`;
      const results=await runTransaction(db,async tx=>{
        const data=await Promise.all(tasks.slice(i,i+100).map(async task=>{
          const srcRef=doc(db,'households',householdId,'days',`${task.pid}_${task.src}`),dstRef=doc(db,'households',householdId,'days',`${task.pid}_${task.dst}`);
          const [srcSnap,dstSnap]=await Promise.all([tx.get(srcRef),tx.get(dstRef)]);return {...task,src:srcSnap.exists()?srcSnap.data():null,dstData:dstSnap.exists()?dstSnap.data():null,ref:dstRef};
        }));
        const saved=[];let skip=0;
        for(const row of data){const p=profiles[row.pid];if(!p||!row.src||(!overwrite&&hasDayContent(row.dstData))){skip++;continue}
          const selections=sanitizeSelectionsForDate(p,row.dst,row.src.selections||{});if(!Object.keys(selections).length){skip++;continue}
          const d={...(row.dstData||{}),profileId:row.pid,date:row.dst,selections,oneOffs:{},consumed:{},updatedAt:Date.now()};d.summary=buildSummary(p,d);d.kcal=totalKcal(p,d);tx.set(row.ref,d);saved.push(d);
        }return {saved,skip};
      });
      copied+=results.saved.length;skipped+=results.skip;
      for(const d of results.saved){const ix=days.findIndex(x=>x.profileId===d.profileId&&x.date===d.date);if(ix<0)days.push(d);else days[ix]=d}
    }
    renderAll();scheduleSiriSync();msg.textContent=`Copia completata: ${copied} menu giornalieri copiati, ${skipped} saltati (vuoti, non compatibili o già compilati).`;
  }catch(e){msg.textContent=`${copied?'Copia interrotta dopo '+copied+' menu. ':''}${e.message}`}
  finally{periodCopyBusy=false;for(const id of ['copyHistoryPeriod','historyPeriodSource','historyPeriodTarget','historyProfile','historyPeriodOverwrite'])$(id).disabled=false;renderPeriodCopyPreview()}
}
$('copyHistoryPeriod').onclick=copyCompletePeriod;
