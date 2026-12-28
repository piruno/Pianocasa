(function(){
  'use strict';
  const $=id=>document.getElementById(id), F=PCFree, S=PCFreeStore, E=PCEstimate;
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
  const btn=(label,cls,act)=>{const b=el('button',label,cls);b.type='button';b.onclick=act;return b};
  const euros=c=>(c/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'}), fmt=n=>n.toLocaleString('it-IT',{maximumFractionDigits:3});
  const message=(text,undoId)=>{const box=$('freeFeedback');box.replaceChildren(document.createTextNode(text));if(undoId)box.append(btn('Annulla','',()=>undo(undoId)))};
  let who,store,flyers,since=0,model={active:[],suggestions:[],recent:[]},zone=null,allSuggestions=false,edit=null;
  let budgetPrices={},budgetEdit=null,removeEdit=null;
  let bridge,module,loading=false,authorized=false,writing=false,problem='',lastCloud=false;
  function gate(text,{login=false,retry=true}={}){
    $('freeGate').hidden=false;$('freeContent').hidden=true;$('freeGateStatus').textContent=text;
    $('freeLogin').hidden=!login;$('freeRetry').hidden=!retry;
  }
  function forgetView(){
    if($('freeEditor').open)$('freeEditor').close();
    if($('freeBudgetEditor').open)$('freeBudgetEditor').close();budgetEdit=null;budgetPrices={};
    if($('freeRemoveConfirm').open)$('freeRemoveConfirm').close();removeEdit=null;$('freeRemoveName').textContent='';$('freeRemoveError').textContent='';
    flyers?.stop();flyers=null;store=null;who=null;authorized=false;model={active:[],suggestions:[],recent:[]};edit=null;
    for(const id of ['freeRows','freeRecent','freeSuggest','freePriceRows','freeBudgetRows','freeFeedback'])$(id).replaceChildren();
    $('freePrefix').value='';$('freeName').value='';$('freeAmount').value='1';$('freeEditNote').value='';$('freeBudgetEditValue').value='';$('freeBudgetTotal').textContent='—';$('freeBudgetRange').textContent='';$('freeBudgetCoverage').textContent='';
  }
  function attach(s){
    if(!s||!S.scope(s))return;
    if(!who||S.scope(who)!==S.scope(s)){
      forgetView();who={...s};store=S.open(who);
      const savedZone=store.settings('zone')||null;
      // The everyday budget is independent of the flyer service. Preserve the
      // previous zone, but only use it after explicit opt-in in this version.
      zone=store.settings('flyers-enabled-v3')===true?savedZone:null;
      budgetPrices=store.settings('budget-price-v1')||{};
      $('freeCity').value=savedZone?.city||'';$('freeRadius').value=savedZone?.radius||15;
      allSuggestions=false;flyers=PCFlyers.service(store,renderPrices);
    }
    $('freeGate').hidden=true;$('freeContent').hidden=false;render();showPair();consumeSiri();
  }
  function safe(f){try{return f()}catch(e){if(store)message('Non salvato: '+e.message);else gate('Memoria del dispositivo non disponibile. Consenti il salvataggio dei dati per usare Spesa.');return null}}
  function stamp(){return since=Math.max(Date.now(),since+1)}
  function write(data,id){
    if(!store||!who||S.scope(S.remember())!==S.scope(who))throw Error('Riapri la lista con il tuo account.');
    const op={...data,id:id||crypto.randomUUID(),at:stamp()};
    store.local(op);return op.id;
  }
  function after(){render();void flush();}
  function makeAdd(name,amount,unit,id){
    name=F.clean(name);amount=F.number(amount,unit);
    if(!F.validName(name))throw Error('Inserisci un nome di prodotto (massimo 90 caratteri).');
    if(amount===null)throw Error('Inserisci una quantità positiva; per pezzi e confezioni usa un numero intero.');
    return write({type:'add',name,amount,unit},id);
  }
  function render(){
    if(!store)return;
    const rows=store.rows(), ops=rows.map(r=>r.op);since=ops.reduce((v,o)=>Math.max(v,o.at),since);
    model=F.project(ops);renderBudget();renderList();renderSuggestions();renderRecent();syncStatus(rows);
    flyers.plan(model.active,zone);renderPrices();
  }
  function syncStatus(rows=store?.rows()||[]){
    const pending=rows.filter(x=>x.pending).length;
    $('freeSync').textContent=(pending?pending+(pending===1?' modifica sul telefono':' modifiche sul telefono')+' · ':'')+
      (!navigator.onLine?'Senza rete: sincronizzo al ritorno della connessione.':problem?(pending?'Sincronizzazione da riprovare.':'Collegamento non disponibile: copia del telefono.'):
      authorized?(pending?'Sincronizzazione in corso…':lastCloud?'Lista sincronizzata':'Collegamento alla lista…'):'Copia del telefono');
  }
  function renderBudget(){
    if(!store)return;
    const sum=E.summarize(model.active,budgetPrices),out=$('freeBudgetRows');out.replaceChildren();
    $('freeBudgetTotal').textContent=!sum.total?'—':!sum.covered?'Da stimare':(sum.covered===sum.total?'≈ ':'Parziale ≈ ')+euros(sum.cost);
    $('freeBudgetRange').textContent=!sum.total?'Aggiungi i prodotti per vedere quanto potresti spendere.':
      !sum.covered?'Non ho ancora una stima utilizzabile per queste voci.':
      sum.low===sum.high?'Totale basato sui prezzi impostati.':'Intervallo indicativo: '+euros(sum.low)+' – '+euros(sum.high);
    $('freeBudgetCoverage').textContent=!sum.total?'':sum.covered===sum.total?(sum.total===1?'Stima dell’unica voce.':'Stima di tutte le '+sum.total+' voci.'):
      sum.covered+' di '+sum.total+' voci stimate · '+(sum.total-sum.covered)+' da definire, escluse dal totale.';
    $('freeBudgetDetails').hidden=!sum.total;
    for(const {row,value} of sum.items){
      const entry=el('div',null,'freeBudgetRow'),info=el('div',null,'freeBudgetInfo');
      info.append(el('b',row.name+' · '+fmt(row.amount)+' '+row.unit));
      if(value){
        const label=value.source==='manual'?'Prezzo personalizzato':value.label+' · formato indicativo';
        info.append(el('small',label+' · '+value.basis));
      }else info.append(el('small','Formato o prodotto non riconosciuto: imposta un prezzo.'));
      const right=el('div',null,'freeBudgetRight');
      right.append(el('strong',value?euros(value.cost):'—'),btn(value?'Modifica':'Imposta','freeBudgetEdit',()=>openBudgetEdit(row)));
      entry.append(info,right);out.append(entry);
    }
  }
  function openBudgetEdit(row){
    budgetEdit={...row};$('freeBudgetEditName').textContent=row.name;$('freeBudgetEditLabel').firstChild.textContent='Prezzo in euro per '+E.priceUnit(row);
    const v=E.estimate({...row,amount:['g','ml'].includes(row.unit)?1000:1},budgetPrices);
    $('freeBudgetEditValue').value=v?String(v.cost/100).replace('.',','):'';
    $('freeBudgetEditError').textContent='';
    $('freeBudgetReset').hidden=!(E.manualKey(row) in budgetPrices);
    $('freeBudgetEditor').showModal();$('freeBudgetEditValue').focus();
  }
  function closeBudgetEdit(){$('freeBudgetEditor').close();budgetEdit=null}
  $('freeBudgetClose').onclick=closeBudgetEdit;
  $('freeBudgetEditor').addEventListener('close',()=>budgetEdit=null);
  $('freeBudgetForm').onsubmit=e=>{
    e.preventDefault();if(!budgetEdit||!store)return;
    const price=E.manualPrice($('freeBudgetEditValue').value);
    if(price===null){$('freeBudgetEditError').textContent='Inserisci un prezzo positivo in euro (es. 2,50).';return;}
    safe(()=>{
      const updated={...budgetPrices,[E.manualKey(budgetEdit)]:price};
      store.settings('budget-price-v1',updated);budgetPrices=updated;closeBudgetEdit();renderBudget();renderList();message('Prezzo personalizzato salvato su questo dispositivo.');
    });
  };
  $('freeBudgetReset').onclick=()=>safe(()=>{
    if(!budgetEdit||!store)return;const updated={...budgetPrices};delete updated[E.manualKey(budgetEdit)];
    store.settings('budget-price-v1',updated);budgetPrices=updated;closeBudgetEdit();renderBudget();renderList();message('Ripristinata la stima automatica.');
  });
  function renderList(){
    const out=$('freeRows');out.replaceChildren();let prev=null;
    $('freeCount').textContent=model.active.length+(model.active.length===1?' prodotto':' prodotti');
    if(!model.active.length){out.append(el('p','La lista è vuota. Scrivi un prodotto o dettalo a Siri.','freeEmpty'));return;}
    for(const x of model.active){
      if(prev!==x.department){prev=x.department;out.append(el('h3',prev))}
      const row=el('div',null,'freeRow'),box=btn('','check',()=>safe(()=>{
        const id=write({type:'buy',targets:x.targets});after();message(x.name+' segnato come acquistato.',id);
      }));box.setAttribute('aria-label','Segna acquistato: '+x.name);
      const title=el('div',null,'freeItemTitle');title.append(el('b',x.name));const estimate=E.estimate(x,budgetPrices);if(estimate)title.append(el('small','≈ '+euros(estimate.cost),'freeItemEstimate'));if(x.note)title.append(el('small',x.note));
      const qty=btn(fmt(x.amount)+' '+x.unit,'qty',()=>startEdit(x,false));qty.setAttribute('aria-label','Modifica quantità e reparto: '+x.name);
      const note=btn('Nota','note'+(x.note?' on':''),()=>startEdit(x,true));note.setAttribute('aria-label','Nota per '+x.name);
      const remove=btn('×','freeRemoveX',()=>askRemove(x));remove.setAttribute('aria-label','Elimina '+x.name+' dalla lista');remove.title='Elimina prodotto';
      row.append(box,title,qty,note,remove);out.append(row);
    }
  }
  // Delete is a distinct synced remove operation, never a purchase. Keep the
  // exact targets visible when the confirmation was opened; concurrent changes
  // must be reviewed rather than accidentally deleting newly added items.
  function askRemove(x){
    if(!store||!x)return;
    const current=model.active.find(y=>y.key===x.key);
    if(!current){message('Questa voce non è più nella lista.');return;}
    removeEdit={...current,targets:[...current.targets]};
    $('freeRemoveName').textContent=current.name+' · '+fmt(current.amount)+' '+current.unit;
    $('freeRemoveError').textContent='';
    $('freeRemoveConfirm').showModal();$('freeRemoveCancel').focus();
  }
  function cancelRemove(){
    if($('freeRemoveConfirm').open)$('freeRemoveConfirm').close();removeEdit=null;
  }
  $('freeRemoveCancel').onclick=cancelRemove;
  $('freeRemoveConfirm').addEventListener('close',()=>{removeEdit=null;});
  $('freeRemoveForm').onsubmit=e=>{
    e.preventDefault();if(!removeEdit||!store)return;
    try{
      const latest=F.project(store.rows().map(r=>r.op));
      const current=latest.active.find(x=>x.key===removeEdit.key);
      if(!current||current.amount!==removeEdit.amount||current.targets.length!==removeEdit.targets.length||
          removeEdit.targets.some(t=>!current.targets.includes(t))){
        $('freeRemoveError').textContent='La voce è cambiata. Annulla e controlla la lista prima di eliminarla.';
        return;
      }
      const name=current.name;
      write({type:'remove',targets:current.targets});
      cancelRemove();after();message(name+' eliminato dalla lista.');
    }catch(error){$('freeRemoveError').textContent='Eliminazione non riuscita: '+error.message;}
  };
  function renderSuggestions(){
    const wrap=$('freeSuggestWrap'),out=$('freeSuggest');out.replaceChildren();wrap.hidden=!model.suggestions.length;
    for(const x of model.suggestions.slice(0,allSuggestions?1000:8)){
      out.append(btn(x.name,'',()=>{$('freeName').value=x.name;$('freeUnit').value=x.unit;$('freeAmount').value='1';$('freeAmount').focus();$('freeAmount').select();message('Scegli la quantità di '+x.name+' e premi Aggiungi.');}));
    }
    $('freeShowSuggestions').hidden=model.suggestions.length<=8;$('freeShowSuggestions').textContent=allSuggestions?'Mostra meno':'Altri suggerimenti';
  }
  function renderRecent(){
    const out=$('freeRecent');out.replaceChildren();
    if(!model.recent.length){out.append(el('p','Qui compariranno i prodotti che segni come acquistati.'));return;}
    for(const h of model.recent.slice(0,10)){const row=el('div',null,'freeRecentRow');row.append(el('span',h.name+' · '+new Date(h.at).toLocaleDateString('it-IT')),btn('Annulla','',()=>undo(h.id)));out.append(row);}
  }
  function undo(id){safe(()=>{write({type:'undo',buy:id});after();message('Acquisto annullato.');})}
  function renderPrices(){
    if(!store||!flyers)return;
    const out=$('freePriceRows');out.replaceChildren();let n=0,cost=0,errors=0,waiting=0,firstError=null;
    const errorCodes=new Set(['network','timeout','blocked','rate','http','format','city']);
    if(zone)for(const x of model.active){
      const o=flyers.lookup(x,zone),state=flyers.status(x,zone),error=errorCodes.has(state.code);
      if(error){errors++;if(!firstError)firstError={x,state}}
      if(!o&&state.code==='pending')waiting++;
      const row=el('div',null,'freePriceRow'),info=el('div');info.append(el('b',x.name));
      if(o){
        n++;cost+=o.cost;
        const a=el('a',o.store+' · '+o.name+(o.size?' · '+o.size:''));a.href=o.url;a.target='_blank';a.rel='noopener noreferrer';
        const meta=el('small');meta.append(a,document.createTextNode(' · fino al '+o.to.split('-').reverse().join('/')));info.append(meta);
        if(error||state.code==='offline')info.append(el('small','Ultima offerta valida salvata.'));
        row.append(info,el('b',euros(o.cost)));
      }else{
        info.append(el('small',state.detail||'Nessun prezzo disponibile.'));row.append(info);
      }
      out.append(row);
    }
    const total=model.active.length,covered=n+'/'+total;$('freeCredit').hidden=n===0;
    $('freeMeter').textContent=!zone?'Facoltativo':!total?'Lista vuota':n?(n===total?'≈ ':'Parziale ≈ ')+euros(cost)+' · '+covered:errors?'Errore ricerca':!navigator.onLine?'Senza rete':waiting||flyers.busy()?'Cerco…':'Nessun prezzo';
    $('freeCoverage').textContent=!zone?'Facoltativo: se vuoi confrontare le offerte, indica il comune e il raggio. Il costo stimato sopra funziona anche senza volantini.':
      zone.city+' · entro '+zone.radius+' km. '+(total===0?'Aggiungi un prodotto per vedere la stima.':n===total?'Tutte le '+total+' voci hanno un prezzo.':n+' di '+total+' voci con un prezzo confrontabile; le altre sono escluse dal subtotale.')+
      (errors?' La ricerca non è riuscita per '+errors+(errors===1?' voce.':' voci.'):!navigator.onLine?' Senza rete uso solo offerte già consultate e ancora valide.':waiting?' Ricerca in corso…':'');
    $('freeNoPrices').hidden=!zone;
    const refresh=$('freePriceRefresh');refresh.hidden=!zone||!total;refresh.disabled=!zone||!total||!flyers.canRetry();
    const diagnostics=$('freePriceDiagnostics');diagnostics.hidden=!firstError;
    if(firstError){
      $('freePriceReason').textContent=firstError.state.detail+' Se il problema persiste, apri la risposta di prova in Safari e verifica se il sito restituisce offerte (JSON) o un messaggio di errore.';
      $('freeApiLink').href=PCFlyers.apiUrl(PCFlyers.queries(firstError.x.name)[0],zone);
    }else $('freeApiLink').removeAttribute('href');
  }
  function startEdit(x,focusNote){
    edit={...x,targets:[...x.targets]};$('freeEditName').textContent=x.name;$('freeEditAmountLabel').firstChild.textContent='Quantità ('+x.unit+')';
    $('freeEditAmount').value=String(x.amount);$('freeEditDept').value=x.department;$('freeEditNote').value=x.note;$('freeEditError').textContent='';
    $('freeEditor').showModal();(focusNote?$('freeEditNote'):$('freeEditAmount')).focus();
  }
  function closeEdit(){$('freeEditor').close();edit=null}
  $('freeClose').onclick=closeEdit;$('freeEditor').addEventListener('close',()=>edit=null);
  $('freeEdit').onsubmit=e=>{
    e.preventDefault();if(!edit)return;
    try{
      const current=model.active.find(x=>x.key===edit.key);
      if(!current||edit.targets.some(t=>!current.targets.includes(t)))throw Error('La voce è cambiata su un altro dispositivo. Chiudi e riaprila.');
      const n=F.number($('freeEditAmount').value,edit.unit);if(n===null)throw Error('Quantità non valida.');
      if(n!==edit.amount){if(current.amount!==edit.amount)throw Error('La quantità è cambiata. Chiudi e riapri la voce.');write({type:'qty',amount:n,unit:edit.unit,targets:edit.targets});}
      const note=F.clean($('freeEditNote').value);if(note!==edit.note)write({type:'note',targets:edit.targets,note});
      const department=$('freeEditDept').value;if(department!==edit.department)write({type:'dept',name:edit.name,department});
      closeEdit();after();message('Modifiche salvate.');
    }catch(error){$('freeEditError').textContent=error.message}
  };
  $('freeRemove').onclick=()=>safe(()=>{if(!edit)return;const x=edit;closeEdit();askRemove(x);});
  for(const u of F.units)$('freeUnit').append(new Option(F.labels[u],u));
  for(const d of F.departments)$('freeEditDept').append(new Option(d,d));
  $('freeAdd').onsubmit=e=>{e.preventDefault();safe(()=>{const name=F.clean($('freeName').value);makeAdd(name,$('freeAmount').value,$('freeUnit').value);$('freeName').value='';$('freeAmount').value='1';$('freeUnit').value='pz';after();message(name+' aggiunto alla lista.');});};
  $('freeShowSuggestions').onclick=()=>{allSuggestions=!allSuggestions;renderSuggestions()};
  $('freeZone').onsubmit=e=>{e.preventDefault();safe(()=>{const city=F.clean($('freeCity').value),radius=Number($('freeRadius').value);if(city.length<2||city.length>80||!Number.isInteger(radius)||radius<1||radius>50){message('Inserisci un comune e un raggio tra 1 e 50 km.');return;}zone={city,radius};store.settings('zone',zone);store.settings('flyers-enabled-v3',true);render();message('Ricerca volantini facoltativa attivata.');});};
  $('freePriceRefresh').onclick=()=>safe(()=>{
    if(!zone)return;
    if(flyers.retry(model.active,zone)){renderPrices();message('Ricerca dei volantini aggiornata.');}
    else message('Attendi prima di riprovare: il catalogo potrebbe aver limitato le richieste.');
  });
  $('freeNoPrices').onclick=()=>safe(()=>{zone=null;store.settings('flyers-enabled-v3',false);store.settings('zone',null);$('freeCity').value='';render();message('Ricerca volantini disattivata.');});
  $('siriJump').onclick=()=>{$('freeSiri').open=true};
  function showPair(){
    const k=store.settings('pair');$('freePair').hidden=!!k;$('freeUnpair').hidden=!k;$('freePrefixBox').hidden=!k;$('freePrefix').value='';
    if(k){const u=new URL('spesa-siri.html',location.href);u.hash='k='+encodeURIComponent(k)+'&item=';$('freePrefix').value=u.href;}
  }
  $('freePair').onclick=()=>safe(()=>{store.settings('pair',crypto.randomUUID());showPair();message('Indirizzo pronto. Copialo nel comando rapido.');});
  $('freeUnpair').onclick=()=>safe(()=>{store.settings('pair',null);showPair();message('Comando disattivato su questo dispositivo.');});
  $('freeCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('freePrefix').value);message('Indirizzo copiato.');}catch{$('freePrefix').focus();$('freePrefix').select();message('Seleziona Copia per copiare l’indirizzo.');}};
  function consumeSiri(){
    if(!store)return;
    const p=new URLSearchParams(location.hash.slice(1));if(!p.has('item')&&!p.has('rid'))return;
    const rid=p.get('rid'),pair=store.settings('pair');
    if(!pair||p.get('k')!==pair||!rid||!/^[-a-f0-9]{36}$/i.test(rid)){message('Comando non collegato a questo browser e profilo. Apri “Aggiungi con Siri” e copia il suo indirizzo personale.');return;}
    safe(()=>{const name=F.voice(p.get('item')),id='siri_'+rid;
      const exists=store.rows().some(r=>r.op.id===id);
      if(!exists)makeAdd(name,1,'pz',id);
      // The command is acknowledged only after the local durable write.
      history.replaceState(null,'',location.pathname+location.search);after();message(exists?'Richiesta già ricevuta.':name+' aggiunto con Siri · 1 pezzo.');
    });
  }
  window.addEventListener('hashchange',()=>safe(consumeSiri));
  async function flush(){
    if(writing||!authorized||!bridge||!navigator.onLine||!store)return;
    writing=true;const dst=who,table=store;
    try{
      while(authorized&&store===table&&navigator.onLine){const batch=table.rows().filter(x=>x.pending).slice(0,30).map(x=>x.op);if(!batch.length)break;
        await bridge.write(dst,batch);batch.forEach(op=>table.accepted(op));
      }
      if(store===table)problem='';
    }catch(e){if(store===table)problem=e.message||'Riprova.';}
    finally{writing=false;if(store)syncStatus();}
  }
  function deny(text){forgetView();try{S.forget()}catch{};gate(text,{login:false,retry:true})}
  const hooks={
    signedOut(){lastCloud=false;forgetView();try{S.forget()}catch{};gate('Accedi con lo stesso account che usi per PianoCasa.',{login:true,retry:false});},
    identifying(uid){authorized=false;lastCloud=false;const s=S.remember();if(s&&s.uid===uid){safe(()=>attach(s));}else{forgetView();if(s)S.forget();gate('Controllo il collegamento alla famiglia…');}},
    ready(s){safe(()=>{S.activate(s);attach(s);authorized=true;problem='';syncStatus();void flush();});},
    received(ops){if(!store||!authorized)return;safe(()=>{for(const op of ops)store.accepted(op);lastCloud=true;problem='';render();});},
    denied:deny,
    problem(e){problem=e?.message||'Collegamento non disponibile.';if(store)syncStatus();else gate('Non riesco a collegarmi. Verifica la rete oppure apri una copia già preparata su questo telefono.');}
  };
  async function connect(){
    if(!navigator.onLine||loading)return;
    if(bridge){bridge.retry();return;}
    loading=true;
    try{module=await import('./spesa-cloud.js');bridge=module.watch(hooks);}
    catch(e){hooks.problem(e);}
    finally{loading=false;}
  }
  $('freeLogin').onsubmit=async e=>{e.preventDefault();try{if(!module)await connect();if(!module)throw Error();await module.login($('freeEmail').value.trim(),$('freePass').value);$('freePass').value='';}catch{$('freeGateStatus').textContent='Accesso non riuscito. Controlla email, password e connessione.';}};
  $('freeRetry').onclick=()=>{if(navigator.onLine)connect();else offline();};
  function offline(){
    try{const s=S.remember();if(s)attach(s);else gate('Per il primo accesso apri Spesa con internet e collegati alla tua famiglia.');}catch(e){hooks.problem(e)}
  }
  function enableCachedButton(){
    if($('freeGate').hidden||!S.remember()||$('freeOpenCopy'))return;
    const b=btn('Apri copia del telefono','',()=>safe(()=>attach(S.remember())));b.id='freeOpenCopy';$('freeGate').append(b);
  }
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{});
  window.addEventListener('offline',()=>{lastCloud=false;offline()});
  window.addEventListener('online',()=>{if(store)render();connect();});
  window.addEventListener('pageshow',()=>{if(store&&S.scope(S.remember())!==S.scope(who)){forgetView();gate('Accedi per aprire la lista.');connect();}else if(store)safe(consumeSiri);});
  window.addEventListener('storage',e=>{if(e.key===S.last&&who&&S.scope(S.remember())!==S.scope(who)){forgetView();gate('Sessione cambiata. Riapri la lista con il tuo account.');connect();}else if(store&&e.key?.startsWith(store.prefix)){if(e.key.includes(':op:')){render();void flush()}else if(e.key.endsWith(':pair'))showPair();else if(e.key.endsWith(':budget-price-v1')){budgetPrices=store.settings('budget-price-v1')||{};renderBudget();renderList();}}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(store){safe(consumeSiri);render();}if(navigator.onLine){if(!authorized)connect();else void flush();}});
  setInterval(()=>{if(document.hidden||!store)return;if(navigator.onLine&&!authorized)connect();else void flush();flyers.plan(model.active,zone);renderPrices();},60000);
  if(!navigator.onLine)offline();else{gate('Apro la lista condivisa…');void connect();setTimeout(()=>safe(enableCachedButton),3000);}
})();
