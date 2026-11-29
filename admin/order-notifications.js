/* Unread customer orders; authenticated, shared server state. */
(() => {
  'use strict';
  const endpoint='https://wildwood-willow-orders.jeromeleegriffin.workers.dev/orders';
  const link=document.getElementById('ww-orders-link');
  const badge=document.getElementById('ww-orders-count');
  if(!link||!badge)return;
  let serial=0, inFlight=null, currentToken=null;
  function token(){
    try{const user=JSON.parse(localStorage.getItem('sveltia-cms.user')||'null');
      return user?.backendName==='github'&&typeof user.token==='string'&&user.token?user.token:null;
    }catch{return null;}
  }
  function display(count){
    const positive=Number.isSafeInteger(count)&&count>0;
    badge.hidden=!positive;badge.textContent=positive?String(count):'';
    link.classList.toggle('has-unread',positive);
    link.setAttribute('aria-label',positive?'Orders, '+count+' unread '+(count===1?'order':'orders'):'Orders');
    link.title=count===null?'Unread order count unavailable':'View customer orders';
  }
  async function refresh(){
    const auth=token();
    if(auth!==currentToken){currentToken=auth;serial++;inFlight=null;display(null);}
    if(!auth){display(null);return;}
    if(document.hidden||location.hash.replace(/^#/,'').split('?')[0].replace(/\/$/,'')!=='/collections')return;
    if(inFlight)return inFlight;
    const generation=++serial;
    inFlight=(async()=>{
      try{
        const res=await fetch(endpoint,{cache:'no-store',headers:{Authorization:'Bearer '+auth},signal:AbortSignal.timeout(12000)});
        if(!res.ok)throw Error('Unavailable');
        const orders=await res.json();
        if(!Array.isArray(orders))throw Error('Invalid order list');
        if(generation===serial&&token()===auth)display(orders.filter(o=>o&&o.status!=='cancelled'&&!o.first_viewed_at).length);
      }catch{if(generation===serial&&token()===auth)display(null);}
      finally{if(generation===serial)inFlight=null;}
    })();
    return inFlight;
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('hashchange',refresh);
  window.addEventListener('storage',e=>{if(e.key==='sveltia-cms.user'||e.key===null)refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(refresh,30000);
  refresh();
})();