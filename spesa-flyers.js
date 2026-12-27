/* Only the product name, town and radius go to the public flyer catalogue.
   Notes, purchases, login and Siri links never leave for this service. */
(function(root){
  'use strict';
  const F=root.PCFree, host='https://www.prezzinvista.it', endpoint=host+'/api/v1/offers';
  const today=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const stop=new Set('a al alla alle ai di da del della delle degli il la le i in con per'.split(' '));
  const words=s=>F.norm(s).split(' ').filter(x=>x&&!stop.has(x)).map(x=>x.length>=4?x.replace(/[aeio]$/,''):x);
  function matches(name,o){
    const query=words(name),full=F.norm(o.name),target=words(o.name),brand=new Set(words(o.brand));
    if(!query.length||!query.every(x=>target.includes(x)))return false;
    const main=target.filter(x=>!brand.has(x));
    if(main.length && !(query.includes(main[0])||query.includes(target[0])&&brand.has(query[0])))return false;
    // Keyword searches often return chocolate "al latte", tomato sauce, etc.
    const exclusions=[
      [/^latte\b/, /cioccolat|detergente|corpo|biscott|merend|cocco|mandorl|soia|avena|riso|polvere|proseguimento/],
      [/^pomodor/, /sugo|passata|pelat|polpa|concentrat|secc|conserv/],
      [/^acqua\b/, /micellare|ossigenata|distillata|profumata/],
      [/^nutella$/, /biscuit|biscott|muffin|gelat|b ready|croissant/],
      [/^pasta\b/, /dentifric|sfoglia|brise|ripiena|frolla|modellare/]
    ];
    return !exclusions.some(([q,x])=>q.test(F.norm(name))&&x.test(full)&&!x.test(F.norm(name)));
  }
  function cleanOffer(o){
    if(!o || !(o.price_eur>0) || !Number.isFinite(o.price_eur) || o.availability!=='verified_nearby' || o.requires_loyalty_card)return null;
    const conditions=F.norm(o.conditions);
    if(conditions && !['quantita limitata','fino ad esaurimento scorte','fino a esaurimento scorte','fino ad esaurimento','fino a esaurimento','offerta valida salvo esaurimento scorte'].includes(conditions))return null;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(o.valid_until)||!/^\d{4}-\d{2}-\d{2}$/.test(o.valid_from))return null;
    let url;try{url=new URL(o.url);if(url.origin!==host||url.username||url.password)return null}catch{return null}
    return {name:F.clean(o.name).slice(0,200),brand:F.clean(o.brand),size:F.clean(o.size),store:F.clean(o.store),from:o.valid_from,to:o.valid_until,
      cents:Math.round(o.price_eur*100),qty:Number(o.quantity)||0,qu:F.norm(o.quantity_unit),url:url.href};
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
    const dest=metric[row.unit.toLowerCase()],src=metric[denom];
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
  function parseResponse(raw,name,zone){
    if(!raw||!Array.isArray(raw.offers))throw Error('Risposta del catalogo non disponibile.');
    if(zone){const cityKey=s=>F.norm(F.clean(s).replace(/\s*\([a-z]{2}\)\s*$/i,''));
      if(!raw.city||cityKey(raw.city)!==cityKey(zone.city)||Number(raw.radius_km)!==zone.radius)throw Error('Comune o raggio non confermato dal catalogo.');}
    return raw.offers.map(cleanOffer).filter(o=>o&&matches(name,o));
  }
  function cacheKey(name,c){return JSON.stringify([F.norm(c.city),c.radius,F.norm(name)]);}
  function service(db,changed,fetcher=(...args)=>fetch(...args)){
    let stopped=false, running=false, desired=[],next=0,timer=null, blockUntil=0;
    let cache=db.settings('flyers')||{};
    const keyOf=(row,c)=>cacheKey(row.name,c);
    const notify=()=>{if(!stopped)changed()};
    function trim(){const entries=Object.entries(cache).sort((a,b)=>b[1].at-a[1].at).slice(0,75);let size=0;cache=Object.fromEntries(entries.filter(pair=>{size+=JSON.stringify(pair).length;return size<180000}));try{db.settings('flyers',cache)}catch{/* list data always take priority */}}
    function lookup(row,c){if(!c?.city)return null;const v=cache[keyOf(row,c)];if(!v||Date.now()-v.at>86400000)return null;return best(row,v.offers||[]);}
    async function pump(){
      if(stopped||running||!navigator.onLine||!desired.length)return;
      const wait=Math.max(next,blockUntil)-Date.now();if(wait>0){clearTimeout(timer);timer=setTimeout(pump,wait);return}
      const job=desired.shift(),{row,c,k}=job,old=cache[k],now=Date.now();
      if(old&&old.retry>now){pump();return}
      running=true;next=now+1000;
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
      try{
        const u=new URL(endpoint);u.search=new URLSearchParams({query:row.name,city:c.city,radius_km:String(c.radius),limit:'40'}).toString();
        const r=await fetcher(u.href,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if(r.status===429){const h=Number(r.headers?.get('Retry-After'));blockUntil=Date.now()+Math.max(60,Math.min(3600,h||60))*1000;}
        if(!r.ok)throw Error('Servizio volantini non disponibile.');
        const offers=parseResponse(await r.json(),row.name,c);
        if(!stopped){cache[k]={at:now,retry:now+(offers.length?6:2)*3600000,offers};trim();}
      }catch{if(!stopped){cache[k]={...old,at:old?.at||now,retry:Date.now()+120000,offers:old?.offers||[],error:true};trim();}}
      finally{clearTimeout(timeout);running=false;notify();if(!stopped)pump();}
    }
    function plan(rows,c){
      if(stopped)return;desired=[];
      if(c?.city&&navigator.onLine){
        const seen=new Set();
        for(const row of rows){const k=keyOf(row,c);if(seen.has(k)||cache[k]?.retry>Date.now())continue;seen.add(k);desired.push({row,c,k});}
      }
      pump();
    }
    return {plan,lookup,busy:()=>running||!!desired.length,failed:(r,c)=>!!cache[keyOf(r,c)]?.error,stop(){stopped=true;clearTimeout(timer);desired=[];}};
  }
  root.PCFlyers={today,matches,cleanOffer,packs,best,parseResponse,service};
})(typeof window==='undefined'?globalThis:window);
