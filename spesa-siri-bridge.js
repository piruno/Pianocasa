// The landing page turns each new Shortcuts run into one request; refreshing
// the destination retains the same ID. The product and pairing stay in #.
(function(){
  const p=new URLSearchParams(location.hash.slice(1));
  if(!p.has('rid')){p.set('rid',crypto.randomUUID());history.replaceState(null,'','#'+p);}
  const url=new URL('./spesa.html',location.href);url.hash=p.toString();
  location.replace(url.href);
})();
