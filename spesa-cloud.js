// The same Firebase project, session and household membership as PianoCasa.
// No public write endpoint and no change to the diet or to its Siri links.
import {getApps,initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,getDocFromServer,collection,onSnapshot,writeBatch} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const config=window.PIANOCASA_CONFIG?.firebase;
if(!config || !config.apiKey || config.apiKey.startsWith('INCOLLA_')) throw Error('Configurazione Firebase mancante.');
const app=getApps()[0]||initializeApp(config);
const auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
export function login(email,password){return signInWithEmailAndPassword(auth,email,password);}
export function watch(hooks){
  let epoch=0, stop=()=>{},scope=null;
  const connect=async u=>{
    const mine=++epoch; stop();stop=()=>{};scope=null;
    if(!u){hooks.signedOut();return}
    hooks.identifying(u.uid);
    try{
      const us=await getDocFromServer(doc(db,'users',u.uid));if(mine!==epoch)return;
      const hid=us.data()?.householdId;
      if(!hid){hooks.denied('Collega prima il tuo profilo alla famiglia dalla pagina principale.');return}
      const ms=await getDocFromServer(doc(db,'households',hid,'members',u.uid));if(mine!==epoch)return;
      if(!ms.exists()){hooks.denied('Questo account non risulta nella famiglia.');return}
      scope={uid:u.uid,hid};
      hooks.ready(scope);
      let firstServer=true;
      stop=onSnapshot(collection(db,'households',hid,'manualShopOps'),{includeMetadataChanges:true},snap=>{
        if(mine!==epoch || snap.metadata.fromCache)return;
        // Only a server-confirmed write can clear a local pending entry.
        const docs=firstServer?snap.docs:snap.docChanges({includeMetadataChanges:true}).filter(c=>c.type!=='removed').map(c=>c.doc);
        firstServer=false;hooks.received(docs.filter(d=>!d.metadata.hasPendingWrites).map(d=>({...d.data(),id:d.id})));
      },e=>{if(mine!==epoch)return;if(e.code==='permission-denied'){scope=null;hooks.denied('Accesso alla lista non consentito.')}else hooks.problem(e)});
    }catch(e){if(mine===epoch){if(e.code==='permission-denied')hooks.denied('Accesso alla famiglia non consentito.');else hooks.problem(e)}}
  };
  const unwatch=onAuthStateChanged(auth,connect,hooks.problem);
  return {
    retry:()=>connect(auth.currentUser),
    stop:()=>{epoch++;stop();unwatch();},
    async write(s,ops){
      if(!scope || auth.currentUser?.uid!==s.uid || scope.uid!==s.uid || scope.hid!==s.hid)throw Error('Attendi il collegamento alla famiglia.');
      const b=writeBatch(db);
      for(const op of ops)b.set(doc(db,'households',s.hid,'manualShopOps',op.id),op);
      await b.commit();
    }
  };
}
