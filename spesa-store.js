/* Each local operation has its own key: two tabs never overwrite an array of
   pending taps. Only the last signed-in household can open its offline list. */
(function(root){
  'use strict';
  const ns='pc-free-v1:', last=ns+'session';
  const scope=s=>s && typeof s.uid==='string' && typeof s.hid==='string' && s.uid && s.hid ? encodeURIComponent(s.uid)+'/'+encodeURIComponent(s.hid) : null;
  const read=(k,f=null)=>{const s=localStorage.getItem(k);return s===null?f:JSON.parse(s)};
  const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  function activate(s){if(!scope(s))throw Error('Profilo non collegato.');write(last,{uid:s.uid,hid:s.hid});}
  function forget(){localStorage.removeItem(last)}
  function remember(){return read(last)}
  function open(s){
    const tag=scope(s);if(!tag)throw Error('Famiglia non disponibile.');
    const prefix=ns+tag+':',ops=prefix+'op:';
    const settings=(k,v)=>v===undefined?read(prefix+k):write(prefix+k,v);
    function rows(){const result=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(ops)){const r=read(k);if(r&&root.PCFree.valid(r.op))result.push(r)}}return result}
    function local(op){if(!root.PCFree.valid(op))throw Error('Prodotto o quantità non validi.');
      const k=ops+op.id;if(localStorage.getItem(k)!==null)return false;
      write(k,{op,pending:true});return true;
    }
    function accepted(op){if(!root.PCFree.valid(op))return;
      const k=ops+op.id,old=read(k);if(!old||old.pending)write(k,{op,pending:false});
    }
    return {prefix,settings,rows,local,accepted};
  }
  root.PCFreeStore={last,remember,activate,forget,open,scope};
})(typeof window==='undefined'?globalThis:window);
