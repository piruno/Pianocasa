/* Shared by the online and offline list. Every tap has its own immutable ID;
   purchases refer to the additions visible when the box was ticked. */
(function (root) {
  'use strict';
  const base = root.PCShopping;
  const units = ['pz', 'conf', 'g', 'kg', 'ml', 'L'];
  const labels = {pz:'pezzi',conf:'confezioni',g:'g',kg:'kg',ml:'ml',L:'L'};
  const departments = base.departments;
  const clean = v => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/gu,' ').trim() : '';
  const norm = s => clean(s).toLocaleLowerCase('it').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const validName = s => !!clean(s) && clean(s).length <= 90 && !!norm(s);
  function number(v, unit) {
    if(typeof v!=='number' && (typeof v!=='string' || !/^\d+(?:[.,]\d{1,3})?$/.test(v.trim()))) return null;
    const n=Number(String(v).trim().replace(',','.'));
    return units.includes(unit) && Number.isFinite(n) && n>0 && n<=99999 && Math.abs(n*1000-Math.round(n*1000))<1e-6 && (!['pz','conf'].includes(unit)||Number.isInteger(n)) ? n : null;
  }
  const productName=s=>norm(s).replace(/^(?:il|la|lo|i|gli|le|l) (.+)$/u,'$1');
  const key=(name,unit)=>productName(name)+'|'+unit;
  // Stems below are ordered: a tomato sauce, dish soap or coconut milk is
  // not in the same aisle as a fresh tomato, bath soap or dairy milk.
  const rules=[
    [/^tonno(?: in scatola| in lattina| in vetro| sott olio| all olio| al naturale)?$/,'Conserve e scatolame'],
    [/\b(alimento|cibo|bocconcini|crocchette|croccantini|pat[eè]|biscotti) (?:per )?(?:i |il |la )?(?:can[ei]|gatt[oi])\b|\blettiera\b/,'Animali'],
    [/\b(pannolin\w*|salviette neonato|latte (?:in polvere per neonati|per neonati|di proseguimento|prima infanzia))\b/,'Infanzia'],
    [/\b(carta (igienica|da forno|forno|cucina|assorbente|alluminio)|scottex|fazzolett\w*|tovagliol\w*|stagnola|pellicola|piatti monouso)\b/,'Carta e monouso'],
    [/\b(sapone (?:per |da )?(?:piatti|bucato|pavimenti)|(?:sapone|detersivo|detergente) (?:per )?(?:i )?pavimenti|pastigl\w* (?:per )?lavastoviglie|lavapiatti|lavastoviglie|lavatrice|sacchett\w* (?:per |della )?(?:spazzatura|immondizia)|anticalcare)\b/,'Casa e pulizia'],
    [/\b(latte (?:detergente|corpo)|balsamo (?:per )?capelli|filo interdentale|spazzolin\w*|gel doccia|cotton fioc|crema (?:viso|mani|solare)|collutorio)\b/,'Igiene'],
    [/\b(surgelat\w*|congelat\w*|gelat[oi]|ghiacciol\w*)\b/,'Surgelati'],
    [/\b(succo (?:di |d )?|bevanda|latte (?:vegetale|di (?:soia|avena|mandorla|riso|cocco))|te freddo|cola)\b/,'Bevande'],
    [/\b(passata|pelati|polpa di pomodoro|concentrato di pomodoro|mais in scatola|tonno (?:in |sott |al |all )?(?:scatola|olio|naturale)|sgombro in scatola)\b/,'Conserve e scatolame'],
    [/\b(salsa di soia|olio (?:di |d |extravergine|evo)|pesto|origano|basilico secco|spezie|brodo|dado vegetale)\b/,'Condimenti'],
    [/\b(pasta sfoglia|pasta brise\w*|lasagn[ae] pront\w*|insalata russa|insalata di mare)\b/,'Gastronomia e piatti pronti'],
    [/\b(crema (?:spalmabile|di nocciole)|cacao|cioccolat\w* (?:al |fondente|bianco)|caffe|orzo solubile|te verde|te nero)\b/,'Colazione e dolci'],
    [/\b(spaghetti|penne|rigatoni|fusilli|farfalle|tagliatelle|cous ?cous|quinoa|farro|orzo|polenta|fette biscottate|panini|pancarre|piadin\w*)\b/,'Cereali e pane'],
    [/\b(kefir|panna|stracchino|mascarpone|scamorza|burrata|pecorino|gorgonzola|caciotta|emmental|uovo|ova)\b/,'Latticini e uova'],
    [/\b(lim[ei]|cavol\w*|radicchio|rucola|sedan[oi]|aglio|fungh\w*|asparag\w*|porr[oi]|bietol\w*|avocado|ananas|pere|pera|mel[ae]|melone|anguria|albicocc\w*|mirtill\w*|ciliegi\w*|pompelm\w*|clementin\w*)\b/,'Frutta e verdura'],
    [/\b(proteine in polvere|multivitaminico|integrator\w*)\b/,'Integratori']
  ];
  function department(name) {
    const n=productName(name);
    return rules.find(([re])=>re.test(n))?.[1]||base.inferDepartment({name:n,department:'Altro'});
  }
  function voice(raw) {
    let n=clean(raw).replace(/[.!?]+$/u,'').trim()
      .replace(/^(?:(?:per favore[, ]+)?aggiungi\s+(?:(?:alla|nella)\s+(?:mia\s+)?(?:lista(?: della spesa)?|spesa)(?: pianocasa)?\s+)?)/iu,'');
    n=n.replace(/^(?:(?:il|lo|la|i|gli|le|un|una|uno|del|dello|della|dei|degli|delle)\s+|(?:l|un|dell)['’])/iu,'').trim();
    if(!validName(n))throw Error('Non ho ricevuto un nome valido. Detta un solo prodotto (massimo 90 caratteri).');
    return n;
  }
  const validId = s => typeof s==='string' && /^[a-zA-Z0-9_-]{1,90}$/.test(s);
  function valid(e) {
    if(!e || !validId(e.id) || !Number.isSafeInteger(e.at) || e.at<=0)return false;
    if(e.type==='undo')return validId(e.buy);
    if(e.type==='dept')return validName(e.name)&&departments.includes(e.department);
    if(e.type==='add')return validName(e.name)&&number(e.amount,e.unit)!==null;
    if(!Array.isArray(e.targets)||!e.targets.length||e.targets.some(i=>!validId(i)))return false;
    if(e.type==='qty')return number(e.amount,e.unit)!==null;
    if(e.type==='note')return typeof e.note==='string'&&e.note.length<=240;
    return ['buy','remove'].includes(e.type);
  }
  const cmp=(a,b)=>a.at-b.at||(a.id<b.id?-1:a.id>b.id?1:0);
  function project(input) {
    const events=[...new Map(input.filter(valid).map(e=>[e.id,e])).values()].sort(cmp);
    const lots=new Map(),gone=new Set(),depart=new Map(),undone=new Set(),bought=new Map(),recent=[];
    for(const e of events) {
      if(e.type==='add')lots.set(e.id,{...e,key:key(e.name,e.unit),qty:e.amount,note:null});
      if(e.type==='undo')undone.add(e.buy);
      if(e.type==='dept')depart.set(productName(e.name),e.department);
    }
    for(const e of events) {
      if(!e.targets || (e.type==='buy'&&undone.has(e.id)))continue;
      const seen=[...new Set(e.targets)].map(id=>lots.get(id)).filter(Boolean);
      if(e.type==='qty'){
        const targets=seen.filter(x=>x.unit===e.unit);targets.forEach((x,i)=>x.qty=i===0?e.amount:0);
      }else if(e.type==='note'){
        seen.forEach(x=>x.note={at:e.at,id:e.id,text:e.note});
      }else{
        const open=seen.filter(x=>!gone.has(x.id));
        if(e.type==='buy'&&open.length){
          const x=open[0], k=productName(x.name),h=bought.get(k)||{count:0};
          Object.assign(h,{name:x.name,unit:x.unit,at:e.at,count:h.count+1});bought.set(k,h);
          recent.push({id:e.id,name:x.name,at:e.at});
        }
        seen.forEach(x=>gone.add(x.id));
      }
    }
    const items=new Map();
    for(const x of lots.values())if(!gone.has(x.id)){
      const row=items.get(x.key)||{key:x.key,name:x.name,unit:x.unit,amount:0,targets:[],note:null,department:depart.get(productName(x.name))||department(x.name)};
      row.amount+=x.qty;row.targets.push(x.id);
      if(x.note&&(!row.note||cmp(row.note,x.note)<0))row.note=x.note;
      items.set(x.key,row);
    }
    const active=[...items.values()].map(x=>({...x,amount:Math.round(1000*x.amount)/1000,note:x.note?.text||''})).filter(x=>x.amount>0);
    active.sort((a,b)=>departments.indexOf(a.department)-departments.indexOf(b.department)||a.name.localeCompare(b.name,'it'));
    const activeNames=new Set(active.map(x=>productName(x.name)));
    const suggestions=[...bought.values()].filter(x=>!activeNames.has(productName(x.name))).sort((a,b)=>b.count-a.count||b.at-a.at||a.name.localeCompare(b.name,'it'));
    return {active,suggestions,recent:recent.reverse()};
  }
  root.PCFree={clean,norm,number,units,labels,departments,validName,validId,valid,key,voice,department,project};
})(typeof window==='undefined'?globalThis:window);
