/* Only the product name, town and radius go to the public flyer catalogue.
   Notes, purchases, login and Siri links never leave for this service. */
(function(root){
  'use strict';
  const F=root.PCFree, host='https://www.prezzinvista.it', endpoint=host+'/api/v1/offers';
  const today=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const stop=new Set('a al alla alle ai di da del della delle degli il la le i in con per'.split(' '));
  // Conservative equivalents for everyday shopping terms. Match the type of
  // product, not an arbitrary mention of the word on the flyer.
  const floor=/^(?:sapone|detersivo|detergente) (?:per )?(?:i )?pavimenti$/;
  function queries(name){
    return floor.test(F.norm(name)) ? ['detergente pavimenti','detersivo pavimenti','sapone pavimenti'] : [F.clean(name)];
  }
  const semantic=s=>F.norm(s)
    .replace(/\b(?:sapone|detersiv[oi]|detergent[ei]) (?:per )?(?:i )?paviment[oi]\b/g,'detergente pavimenti')
    .replace(/\b(?:panini|pan bauletto|pancarre)\b/g,'pane');
  const words=s=>semantic(s).split(' ').filter(x=>x&&!stop.has(x)).map(x=>x.length>=4?x.replace(/[aeio]$/,''):x);
  function matches(name,o){
    const query=words(name),full=F.norm(o.name),target=words(o.name),brand=new Set(words(o.brand));
    if(!query.length||!query.every(x=>target.includes(x)))return false;
    const main=target.filter(x=>!brand.has(x));
    // Known brands are sometimes listed before the product; a missing brand
    // field shouldn't automatically reject common names.
    const generic=/^(?:yogurt|pane|(?:sapone|detergente|detersivo) (?:per )?(?:i )?pavimenti)$/.test(F.norm(name));
    if(!generic&&main.length && !(query.includes(main[0])||query.includes(target[0])&&brand.has(query[0])))return false;
    const exclusions=[
      [/^latte\b/, /cioccolat|detergente|corpo|biscott|merend|cocco|mandorl|soia|avena|riso|polvere|proseguimento/],
      [/^pomodor/, /sugo|passata|pelat|polpa|concentrat|secc|conserv/],
      [/^acqua\b/, /micellare|ossigenata|distillata|profumata/],
      [/^nutella$/, /biscuit|biscott|muffin|gelat|b ready|croissant/],
      [/^pasta\b/, /dentifric|sfoglia|brise|ripiena|frolla|modellare/],
      [/^yogurt$/, /\b(?:biscott\w*|merend\w*|gelat\w*|torta|snack|muffin|cereali|crema corpo|shampoo|detergente)\b/],
      [/^pane$/, /\b(?:grattugiat\w*|pangrattato|torta|biscott\w*|toast pront\w*)\b/]
    ];
    return !exclusions.some(([q,x])=>q.test(F.norm(name))&&x.test(full)&&!x.test(F.norm(name)));
  }
  const numeric=v=>{
    if(typeof v==='number')return Number.isFinite(v)?v:NaN;
    if(typeof v!=='string'||!/^\s*\d+(?:[.,]\d+)?\s*$/.test(v))return NaN;
    return Number(v.trim().replace(',','.'));
  };
  const loyalty=v=>v!=null&&v!==false&&v!==0&&v!=='0'&&v!=='false';
  const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
  function cleanOffer(o,zone){
    if(!o||typeof o!=='object')return null;
    const price=numeric(o.price_eur);
    if(!(price>0)||loyalty(o.requires_loyalty_card))return null;
    // Do not turn national/unknown availability into a local price. If the
    // API provides a measured distance, it must be inside the chosen radius.
    const distance=numeric(o.distance_km??o.nearest_store?.distance_km??o.store_distance_km);
    if(o.availability&&o.availability!=='verified_nearby')return null;
    if(Number.isFinite(distance)&&zone&&(distance<0||distance>zone.radius))return null;
    if(o.availability!=='verified_nearby'&&!(zone&&Number.isFinite(distance)&&distance>=0))return null;
    const conditions=F.norm(o.conditions);
    if(o.conditions!=null&&typeof o.conditions!=='string'&&!(Array.isArray(o.conditions)&&o.conditions.length===0))return null;
    if(conditions && !['quantita limitata','fino ad esaurimento scorte','fino a esaurimento scorte','fino ad esaurimento','fino a esaurimento','offerta valida salvo esaurimento scorte'].includes(conditions))return null;
    if(!dateOK(o.valid_until)||!dateOK(o.valid_from))return null;
    let url;try{if(typeof o.url!=='string'||!o.url.trim())return null;url=new URL(o.url,host);if(url.origin!==host||url.username||url.password)return null}catch{return null}
    const store=F.clean(o.store)||F.clean(o.store?.name);
    if(!store||!F.clean(o.name))return null;
    return {name:F.clean(o.name).slice(0,200),brand:F.clean(o.brand),size:F.clean(o.size),store,from:o.valid_from,to:o.valid_until,
      cents:Math.round(price*100),qty:numeric(o.quantity)||0,qu:F.norm(o.quantity_unit),url:url.href};
  }
  const parseNum=s=>Number(s.replace(',','.'));
  function packs(row,o){
    let s=o.size.toLowerCase().replace(/×/g,'x'),n=0;
    const multi=s.match(/(?:^|\b)(\d{1,3})\s*x\s*\d+(?:[.,]\d+)?\s*(?:kg|g|ml|cl|l|pz)\b/i);
    const count=s.match(/\b(\d{1,3})\s*(?:pz|pezz[oi]|rotol[oi]|bottigli[ae]|vasett[oi]|uova|lattin[ae]|capsule|cialde|bustin[ae])\b/);
    const denom=o.qu;
    const loose=/\b(?:al\s+(?:kg|chilo|litro)|all.etto|sfus[oaie])\b|(?:€|eur)\s*\/\s*(?:kg|l)\b/i.test(s+' '+o.name);
    if(row.unit==='conf')return loose?null:row.amount;
    if(row.unit==='pz'){
      if(loose)return null;
      if(['pz','pezzi','pezzo','pcs'].includes(denom)&&o.qty>0)n=o.qty;
      else n=multi?Number(multi[1]):count?Number(count[1]):0;
      if(!n&&((!s&&/\b(uova|rotoli|capsule|cialde)\b/.test(F.norm(row.name)))||(!s&&F.department(row.name)==='Frutta e verdura')))return null;
      // A bag or tray of produce sold by weight is not a single fruit.
      if(!n&&F.department(row.name)==='Frutta e verdura')return null;
      if(!n&&/\d\s*\+\s*\d|\d\s*x\s*\d/.test(s))return null;
      return Math.ceil(row.amount/(n||1));
    }
    const metric={g:['g',1],kg:['g',1000],ml:['ml',1],cl:['ml',10],l:['ml',1000],litri:['ml',1000]};
    const dest=metric[row.unit.toLowerCase()],src=metric[denom];if(!dest)return null;
    let capacity=src&&src[0]===dest[0]&&o.qty>0?src[1]*o.qty:0;
    if(!capacity){const m=s.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l)\b/);if(m&&metric[m[2]][0]===dest[0])capacity=parseNum(m[1])*metric[m[2]][1]*(multi?Number(multi[1]):1);}
    if(!capacity && loose){if(/(?:kg|chilo)\b/i.test(s+' '+o.name)&&dest[0]==='g')capacity=1000;else if(/\blitro\b/i.test(s+' '+o.name)&&dest[0]==='ml')capacity=1000;}
    if(!capacity)return null;
    const ratio=(row.amount*dest[1])/capacity;
    return loose?ratio:Math.ceil(ratio-1e-10);
  }
  function best(row,offers,day=today()){
    let chosen=null;
    for(const o of offers){
      if(o.from>day||o.to<day||!matches(row.name,o))continue;
      const n=packs(row,o);if(!(n>0))continue;
      const cost=Math.round(o.cents*n);if(!Number.isSafeInteger(cost)||cost<1)continue;
      if(!chosen||cost<chosen.cost)chosen={...o,cost,packs:n};
    }
    return chosen;
  }
  function cityKey(value){
    const s=typeof value==='object'&&value?value.name:value;
    const key=F.norm(F.clean(s).replace(/\s*\([a-z]{2}\)\s*$/i,''));
    return key;
  }
  function sameCity(a,b){return !!cityKey(a)&&cityKey(a)===cityKey(b);}
  function catalogError(code,detail){
    const e=new Error(detail);e.code=code;return e;
  }
  function parseResponse(raw,name,zone){
    if(!raw||typeof raw!=='object'||!Array.isArray(raw.offers))throw catalogError('format','Risposta del catalogo non riconosciuta.');
    if(zone){
      // Some responses omit the echo of query parameters. If given, verify it;
      // otherwise accept only offers that carry local verification/distance.
      const echoedCity=raw.city??raw.location?.city, echoedRadius=raw.radius_km??raw.location?.radius_km;
      if(echoedCity!=null&&!sameCity(echoedCity,zone.city)){
        // Never silently substitute a different location or radius.
        throw catalogError('city','Comune restituito diverso da quello richiesto'+(cityKey(echoedCity)?': '+F.clean(typeof echoedCity==='object'?echoedCity.name:echoedCity).slice(0,100):'')+'.');
      }
      if(echoedRadius!=null&&numeric(echoedRadius)!==zone.radius)throw catalogError('city','Raggio restituito diverso da quello richiesto.');
    }
    const relevant=raw.offers.filter(o=>o&&matches(name,o));
    const offers=relevant.map(o=>cleanOffer(o,zone)).filter(Boolean);
    return {offers,rawCount:raw.offers.length,relevantCount:relevant.length};
  }
  function cacheKey(name,c){return JSON.stringify([F.norm(c.city),c.radius,F.norm(name)]);}
  function apiUrl(name,c){
    const u=new URL(endpoint);u.search=new URLSearchParams({query:name,city:c.city,radius_km:String(c.radius)}).toString();return u.href;
  }
  function failure(e){
    if(e?.code)return {code:e.code,detail:e.message};
    if(e?.name==='AbortError')return {code:'timeout',detail:'Il catalogo non ha risposto entro 20 secondi.'};
    return {code:'network',detail:'Il browser non riesce a leggere il catalogo (rete, protezione del sito o CORS).'};
  }
  function service(db,changed,fetcher=(...args)=>fetch(...args)){
    let stopped=false, running=false, runningKey='', desired=[],next=0,timer=null, blockUntil=0,blocked=null,lastManual=0;
    // Reset only cached flyer results so failures from v20.0.1 do not
    // prevent the new lookup. The shopping list and Siri keys are unchanged.
    let cache=db.settings('flyers-v2')||{};
    const savedBlock=db.settings('flyers-v2-block');
    if(savedBlock?.until>Date.now()&&savedBlock.error){blockUntil=savedBlock.until;blocked=savedBlock.error;}
    function rememberBlock(){try{db.settings('flyers-v2-block',blocked?{until:blockUntil,error:blocked}:null)}catch{}}
    const keyOf=(row,c)=>cacheKey(row.name,c);
    const notify=()=>{if(!stopped)changed()};
    function trim(){const entries=Object.entries(cache).sort((a,b)=>b[1].at-a[1].at).slice(0,75);let size=0;cache=Object.fromEntries(entries.filter(pair=>{size+=JSON.stringify(pair).length;return size<180000}));try{db.settings('flyers-v2',cache)}catch{/* list data always take priority */}}
    function lookup(row,c){if(!c?.city)return null;const v=cache[keyOf(row,c)];if(!v||Date.now()-v.at>86400000)return null;return best(row,v.offers||[]);}
    function status(row,c){
      if(!c?.city)return {code:'disabled'};
      const k=keyOf(row,c),v=cache[k];
      if(!navigator.onLine)return {code:'offline',detail:'Senza connessione'};
      if(v?.error&&v.retry>Date.now())return v.error;
      if(blocked&&blockUntil>Date.now())return blocked;
      if(runningKey===k||desired.some(j=>j.k===k))return {code:'pending',detail:'Ricerca in corso…'};
      if(v?.error)return v.error;
      if(!v)return {code:'pending',detail:'In attesa della ricerca…'};
      if(v.offers?.length)return {code:'incompatible',detail:'Offerte trovate ma quantità, unità o validità non confrontabili.'};
      if(v.relevantCount>0)return {code:'excluded',detail:'Offerte trovate, ma non verificabili, condizionate o senza un prezzo utilizzabile.'};
      return {code:'empty',detail:'Nessuna offerta pertinente nei volantini attivi.'};
    }
    async function pump(){
      if(stopped||running||!navigator.onLine||!desired.length)return;
      const wait=Math.max(next,blockUntil)-Date.now();if(wait>0){clearTimeout(timer);timer=setTimeout(pump,wait);return}
      const {row,c,k}=desired.shift(),old=cache[k],now=Date.now();
      if(old&&old.retry>now){pump();return}
      running=true;runningKey=k;next=now+1200;
      let offers=[],rawCount=0,relevantCount=0;
      try{
        for(const term of queries(row.name)){
          // One request at a time; even synonym fallbacks respect the rate limit.
          const delay=next-Date.now();if(term!==queries(row.name)[0]&&delay>0)await new Promise(r=>setTimeout(r,delay));
          if(stopped)return;
          next=Date.now()+1200;
          const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
          try{
            const r=await fetcher(apiUrl(term,c),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',headers:{Accept:'application/json'}});
            if(r.status===429){
              const value=r.headers?.get('Retry-After'),seconds=numeric(value);
              const retry=Number.isFinite(seconds)?seconds*1000:Date.parse(value)-Date.now();
              blockUntil=Date.now()+Math.max(60000,Number.isFinite(retry)?retry:120000);
              throw catalogError('rate','Limite delle richieste raggiunto (HTTP 429). Attendi prima di riprovare.');
            }
            if(r.status===403||r.status===401){
              blockUntil=Date.now()+15*60000;
              throw catalogError('blocked','Il servizio ha rifiutato la richiesta (HTTP '+r.status+').');
            }
            if(!r.ok)throw catalogError('http','Errore del catalogo (HTTP '+r.status+').');
            let raw;try{raw=await r.json()}catch(e){if(controller.signal.aborted)throw e;throw catalogError('format','Il catalogo non ha restituito dati JSON.')}
            const data=parseResponse(raw,row.name,c);
            rawCount+=data.rawCount;relevantCount+=data.relevantCount;offers.push(...data.offers);
          }finally{clearTimeout(timeout)}
          if(best(row,offers))break;
        }
        if(!stopped){blocked=null;rememberBlock();cache[k]={at:Date.now(),retry:Date.now()+(offers.length?6:1)*3600000,offers,rawCount,relevantCount};trim();}
      }catch(e){
        if(!stopped){
          const error=failure(e);
          // Keep good historical results until their normal validity expires.
          if(['blocked','rate','network','timeout','http','format'].includes(error.code)){
            blockUntil=Math.max(blockUntil,Date.now()+120000);blocked=error;rememberBlock();
            // Do not repeatedly hit a service that is rejecting requests.
            // Other rows will be retried after the cooldown.
            desired=[];
          }
          if(offers.length&&best(row,offers))cache[k]={at:Date.now(),retry:blockUntil||Date.now()+120000,offers,rawCount,relevantCount,error};
          else cache[k]={...old,at:old?.at||Date.now(),retry:Math.max(Date.now()+120000,blockUntil),offers:old?.offers||[],error};
          trim();
        }
      }finally{running=false;runningKey='';notify();if(!stopped)pump();}
    }
    function plan(rows,c){
      if(stopped)return;desired=[];
      if(c?.city&&navigator.onLine&&Date.now()>=blockUntil){
        const seen=new Set();
        for(const row of rows){const k=keyOf(row,c);if(seen.has(k)||k===runningKey||cache[k]?.retry>Date.now())continue;seen.add(k);desired.push({row,c,k});}
      }
      pump();
    }
    function retry(rows,c){
      if(stopped||running||!navigator.onLine||Date.now()<blockUntil||Date.now()-lastManual<15000)return false;
      lastManual=Date.now();
      for(const row of rows){const v=cache[keyOf(row,c)];if(v)v.retry=0;}
      plan(rows,c);notify();return true;
    }
    return {plan,lookup,status,retry,busy:()=>running||!!desired.length,canRetry:()=>!running&&navigator.onLine&&Date.now()>=blockUntil&&Date.now()-lastManual>=15000,stop(){stopped=true;clearTimeout(timer);desired=[];}};
  }
  root.PCFlyers={today,matches,cleanOffer,packs,best,parseResponse,queries,apiUrl,service};
})(typeof window==='undefined'?globalThis:window);
