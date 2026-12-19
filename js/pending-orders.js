/* Saved orders contain only random order numbers; current status comes from the server. */
(() => {
 const key='ww-saved-orders-v1', api='https://wildwood-willow-orders.jeromeleegriffin.workers.dev';
 const valid=id=>typeof id==='string'&&/^ORDER-[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/.test(id);
 const by=id=>document.getElementById(id);
 const normalize=id=>String(id||'').trim().toUpperCase();
 let ids=[],active=null,serial=0,timer,paying=false;
 try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))ids=saved.filter(valid).slice(0,20);}catch{}
 function remember(id){id=normalize(id);if(!valid(id))return;ids=[id,...ids.filter(x=>x!==id)].slice(0,20);try{localStorage.setItem(key,JSON.stringify(ids));}catch{}}
 function paymentAllowed(order,now=Date.now()){return order?.status==='awaiting_payment'&&Number.isFinite(order.holdExpiresAt)&&order.holdExpiresAt*1000>now&&['cashapp','venmo'].includes(order.paymentMethod)&&Number.isSafeInteger(order.totalCents)&&order.totalCents>=0;}
 // v2: build amount-prefilled links from the server-verified saved order.
 function paymentLink(order,now=Date.now()){
  if(!paymentAllowed(order,now)||!valid(order.id)||order.totalCents===0)return null;
  const amount=(order.totalCents/100).toFixed(2);
  if(order.paymentMethod==='cashapp')return 'https://cash.app/$WWBotanicals26/'+amount;
  const params=new URLSearchParams({txn:'pay',amount,note:order.id,audience:'private'});
  return 'https://venmo.com/WWBotanicals26?'+params.toString();
 }
 function showOptions(id){const select=by('pending-order-select');select.replaceChildren(...ids.map((value,i)=>{const option=document.createElement('option');option.value=value;option.textContent='Order '+value.slice(-12);return option;}));select.value=id;by('pending-select-label').hidden=ids.length<2;}
 function show(order){
  active=order;const amount='$'+(order.totalCents/100).toFixed(2), method=order.paymentMethod==='cashapp'?'Cash App':'Venmo';
  const awaiting=paymentAllowed(order),link=paymentLink(order);
  by('guest-receipt').hidden=false;by('guest-order-number').value=order.id;
  const empty=document.querySelector('#cart-items .empty');if(empty)empty.hidden=true;
  by('guest-receipt-title').textContent=awaiting?'Order saved • Awaiting payment':'Your saved order';
  by('guest-order-detail').textContent=(order.fulfillment==='pickup'?'Delivery method: '+(order.pickupLabel||'Local pickup'):'Delivery method: Shipping')+'\nOrder total: '+amount+'\n'+(awaiting?'Items held until '+new Date(order.holdExpiresAt*1000).toLocaleString()+'.\n'+(order.totalCents===0?'No payment is required. Contact the shop to confirm your order.':order.paymentMethod==='cashapp'?'The amount is included in the payment link. Paste the copied order number into the payment note if needed.':'The amount and order number are included in the Venmo payment link. Check both before paying.')+' If you already paid, do not pay again; the shop verifies payment manually.':order.status==='awaiting_payment'?'The payment window has expired. Do not send payment. Contact the store if you already paid; otherwise place a new order.':'Status: '+order.status.replaceAll('_',' '));
  const pay=by('guest-pay');if(link)pay.href=link;else pay.removeAttribute('href');pay.textContent='Pay '+amount+' with '+method;pay.hidden=!link;
  by('copy-payment-amount').hidden=!link;
  showOptions(order.id);clearTimeout(timer);if(awaiting)timer=setTimeout(()=>{pay.hidden=true;open(order.id);},Math.max(0,order.holdExpiresAt*1000-Date.now()+50));
 }
 async function open(raw){
  const id=normalize(raw),n=++serial;
  by('guest-receipt').hidden=true;by('guest-pay').hidden=true;by('copy-payment-amount').hidden=true;by('guest-copy-status').textContent='';by('recover-status').textContent='Checking order status…';
  if(!valid(id)){by('recover-status').textContent='Enter your complete order number.';return false;}
  try{
   const res=await fetch(api+'/order-status',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({id})});
   const data=await res.json();if(n!==serial)return false;
   if(res.status===404){ids=ids.filter(x=>x!==id);try{localStorage.setItem(key,JSON.stringify(ids));}catch{} active=null;clearTimeout(timer);by('guest-receipt').hidden=true;throw Error('This order is no longer available. Do not send payment.');}
   if(!res.ok)throw Error(data.error||'Unable to check order.');
   remember(id);show(data.order);by('recover-status').textContent='';return true;
  }catch(error){if(n===serial){by('recover-order').open=true;by('recover-status').textContent=error.message||'Unable to check order. Please try again.';}return false;}
 }
 async function copy(){const input=by('guest-order-number');if(!input.value)return;const status=by('guest-copy-status');try{await navigator.clipboard.writeText(input.value);status.textContent='Order number copied.';}catch{input.focus();input.select();input.setSelectionRange(0,input.value.length);let ok=false;try{ok=document.execCommand('copy');}catch{}status.textContent=ok?'Order number copied.':'Order number selected. Use your device’s Copy option.';}}
 function init(){
  by('copy-order-number').onclick=copy;
  by('copy-payment-amount').onclick=async()=>{if(!active||!paymentAllowed(active))return;const amount=(active.totalCents/100).toFixed(2);try{await navigator.clipboard.writeText(amount);by('guest-copy-status').textContent='Payment amount copied: $'+amount;}catch{by('guest-copy-status').textContent='Enter $'+amount+' in your payment app.';}};
  by('guest-order-number').onclick=()=>by('guest-order-number').select();
  by('recover-order-form').onsubmit=e=>{e.preventDefault();open(by('recover-order-id').value);};
  by('refresh-order-status').onclick=()=>active&&open(active.id);
  by('pending-order-select').onchange=e=>open(e.target.value);
  by('guest-pay').addEventListener('click',async e=>{
    e.preventDefault();
    if(paying||!active)return;
    const id=active.id;paying=true;
    try{
      // Best effort clipboard copy while the user gesture is still active.
      try{await navigator.clipboard.writeText(id);}catch{}
      if(await open(id)){const link=paymentLink(active);if(link)location.assign(link);}
    }finally{paying=false;}
  });
  const fromEmail=normalize(new URLSearchParams(location.hash.slice(1)).get('order'));
  if(valid(fromEmail)){history.replaceState(null,'',location.pathname+location.search);by('recover-order-id').value=fromEmail;open(fromEmail);}
  else if(ids.length){
   const recover=by('recover-order');
   const saved=document.createElement('button');saved.type='button';saved.textContent='View most recent saved order';
   saved.onclick=()=>open(ids[0]);recover.append(saved);
  }
  window.addEventListener('pageshow',e=>{if(e.persisted&&active)open(active.id);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active)open(active.id);});
 }
 window.WWPendingOrders={remember,open,paymentAllowed,paymentLink};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
