/* Planning estimates, not a live supermarket price feed. All amounts are cents. */
(function(root){
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const departments=['Frutta e verdura','Carne','Pesce','Latticini e uova','Salumi','Cereali e pane','Legumi','Conserve e scatolame','Condimenti','Frutta secca e snack','Colazione e dolci','Surgelati','Gastronomia e piatti pronti','Bevande','Vini e birre','Infanzia','Animali','Integratori','Casa e pulizia','Carta e monouso','Igiene','Altro'];
 function inferDepartment(x){
  const n=norm(x.name);
  const rules=[[/carta igienica|tovagliol|pellicol|carta forno|carta cucina|bicchieri monouso/,'Carta e monouso'],[/shampoo|bagnoschiuma|dentifric|deodorant|sapone|assorbenti|rasoi|crema corpo/,'Igiene'],[/detersiv|detergent|candeggina|sgrassator|ammorbidente|spugne|sacchi|scopa/,'Casa e pulizia'],[/crocchett|lettiera|cibo.*(cane|gatto)/,'Animali'],[/pannolin|omogeneizzat|latte.*infanzia/,'Infanzia'],[/\b(birra|vino|prosecco|liquore|grappa)\b/,'Vini e birre'],[/surgel|congel|gelat/,'Surgelati'],[/^latte\b|yogurt|ricotta|mozzarella|parmigiano|grana|formaggio|feta|uova|albume|burro/,'Latticini e uova'],[/prosciutto|salame|bresaola|mortadella|speck|pancetta/,'Salumi'],[/tonno.*(scatola|olio|naturale)|sardine.*scatola|pelati|passata|conserva/,'Conserve e scatolame'],[/\b(tonno|salmone|merluzzo|orata|branzino|gamberi|pesce|acciughe)\b/,'Pesce'],[/pollo|tacchino|manzo|vitello|maiale|coniglio|hamburger|salsiccia/,'Carne'],[/ceci|fagioli|lenticchie|legumi|piselli/,'Legumi'],[/nutella|marmellata|confettura|biscott|caffe|miele|zucchero|merend|tisana|cornett/,'Colazione e dolci'],[/noci|nocciole|mandorl|anacardi|pistacchi|arachidi|patatine|cioccolato|snack/,'Frutta secca e snack'],[/^pasta\b|^riso\b|farina|pane|cracker|grissin|gallette|avena|cereali/,'Cereali e pane'],[/\bolio\b|aceto|sale|pepe|sugo|maionese|ketchup/,'Condimenti'],[/^acqua\b|succo|bibita|coca cola|aranciata|bevanda|energy drink/,'Bevande'],[/pomodor|insalata|lattuga|zucchin|carot|patat|cipoll|broccol|spinac|peperon|melanzan|finocch|cetriol|zucca|frutta|verdura|mele?\b|pere?\b|banan|aranc|mandarin|kiwi|limon|fragol|pesche?|uva\b/,'Frutta e verdura']];
  return rules.find(([re])=>re.test(n))?.[1]||x.department||'Altro';
 }
 function quantity(amount,unit){const n=Number(amount),u=norm(unit);if(!Number.isFinite(n)||n<0)return null;
  if(['g','grammi','kg','chilogrammi'].includes(u))return{amount:n*(u==='kg'||u==='chilogrammi'?1000:1),unit:'g'};
  if(['ml','l','litri','litro'].includes(u))return{amount:n*(u==='ml'?1:1000),unit:'ml'};
  if(['pz','pezzi','pezzo'].includes(u))return{amount:n,unit:'pz'};
  if(['confezione','confezioni','conf'].includes(u))return{amount:n,unit:'conf'};
  return{amount:n,unit:u};
 }
 // Editable budgeting assumptions, deliberately labelled as indicative in the UI.
 const perKg={'Frutta e verdura':300,'Carne':1200,'Pesce':1800,'Latticini e uova':1000,'Salumi':2000,'Cereali e pane':350,'Legumi':400,'Conserve e scatolame':600,'Condimenti':800,'Frutta secca e snack':1500,'Colazione e dolci':700,'Surgelati':700};
 function indicative(x,q){const n=norm(x.name);let rate;
  if(q.unit==='g')rate=perKg[inferDepartment(x)]/1000;
  if(q.unit==='ml'){if(/^latte\b/.test(n))rate=.16;else if(/^acqua\b/.test(n))rate=.04;else if(/olio/.test(n))rate=.9;else if(inferDepartment(x)==='Bevande')rate=.18;}
  if(q.unit==='pz'){if(/uov/.test(n))rate=35;else if(/yogurt/.test(n))rate=70;else if(/shampoo|bagnoschiuma|dentifric/.test(n))rate=300;else if(/mele?\b|pere?\b|banan|pomodor|aranc|kiwi/.test(n))rate=55;}
  return Number.isFinite(rate)?{cents:Math.round(rate*q.amount),source:'Valore orientativo impostato nell’app',kind:'indicative'}:null;
 }
 function lineEstimate(x,{records=[],store='general',offers=null,today=''}={}){
  const q=quantity(x.amount,x.unit);if(!q)return null;if(q.amount===0)return{cents:0,source:'Quantità zero',kind:'zero'};
  const manual=records.filter(r=>r.type==='budgetPrice'&&r.store===store&&norm(r.name)===norm(x.name)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).find(r=>quantity(r.amount,r.unit)?.unit===q.unit&&Number(r.amount)>0&&Number.isSafeInteger(r.cents)&&r.cents>=0);
  if(manual){const base=quantity(manual.amount,manual.unit);return{cents:Math.round(manual.cents*q.amount/base.amount),source:'Prezzo impostato da te',kind:'manual'}}
  if(offers&&(store==='general'||/tosano/i.test(offers.store||''))){const row=offers.items?.find(r=>r.key===x.key),key=offers.storeIndex+'|'+x.key;const base=row?.base,offer=row?.offer;
   const better=root.PCCore?.offerBetter(base,offer),valid=p=>p?.confirmed&&Number.isSafeInteger(p.totalCents)&&p.totalCents>=0&&p.validUntil>=today&&(!p.validFrom||p.validFrom<=today);
   const p=offers.choices?.values?.[key]&&better&&valid(offer)?offer:base,pq=p&&quantity(p.amount,p.unit);
   if(valid(p)&&pq?.unit===q.unit&&pq.amount>=q.amount)return{cents:p.totalCents,source:'Confronto · '+offers.store,kind:'comparison'};
  }
  for(const receipt of records.filter(r=>r.type==='receipt'&&r.verified&&(store==='general'||/tosano/i.test(r.store||''))).sort((a,b)=>String(b.date).localeCompare(String(a.date)))){
   for(const row of receipt.rows||[]){if(!row.verified||row.discount||row.cents<0||!Number.isFinite(row.cents)||norm(row.product||row.name)!==norm(x.name)||!(row.quantity>0))continue;
    const pack=quantity(row.packAmount,row.packUnit);if(!pack||pack.amount<=0||pack.unit!==q.unit)continue;
    return{cents:Math.round(Math.ceil(q.amount/pack.amount)*(row.cents/row.quantity)),source:'Scontrino '+receipt.date+' · '+receipt.store,kind:'receipt'};
   }
  }
  return indicative(x,q);
 }
 function estimate(items,options){const lines=items.map(x=>({key:x.key,name:x.name,amount:x.amount,unit:x.unit,price:lineEstimate(x,options)}));return{totalCents:lines.reduce((n,x)=>n+(x.price?.cents||0),0),covered:lines.filter(x=>x.price).length,count:lines.length,lines};}
 function periodPairs(source,target,addDays){if(!source||!target||source.id===target.id)throw Error('Scegli due periodi diversi.');const pairs=[];for(let s=source.from,t=target.from;s<=source.to&&t<=target.to;s=addDays(s,1),t=addDays(t,1)){if(pairs.length>=366)throw Error('Periodo troppo lungo.');pairs.push([s,t])}return pairs;}
 root.PCShopping={departments,inferDepartment,quantity,estimate,lineEstimate,periodPairs,norm};
})(typeof window!=='undefined'?window:globalThis);
