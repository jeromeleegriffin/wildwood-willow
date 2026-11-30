/* v2: foreground new-order alerts, shared unread state, optional sound. */
(() => {
  'use strict';
  const endpoint='https://wildwood-willow-orders.jeromeleegriffin.workers.dev/orders';
  const link=document.getElementById('ww-orders-link'),badge=document.getElementById('ww-orders-count');
  const soundKey='ww-order-sound-enabled',seenKey='ww-order-alerted-ids-v2';
  let serial=0,inFlight=null,currentToken=null,audio=null,sound=false,seen=new Set(),activeIds=new Set();
  try{sound=localStorage.getItem(soundKey)==='1';const stored=JSON.parse(sessionStorage.getItem(seenKey)||'[]');if(Array.isArray(stored))seen=new Set(stored.filter(x=>typeof x==='string').slice(-500));}catch{}
  const host=document.createElement('aside');
  host.id='ww-order-alert';
  host.hidden=true;
  host.innerHTML='<div class="ww-alert-heading" role="alert" aria-live="assertive"><strong id="ww-alert-title">New order received!</strong><span id="ww-alert-detail"></span></div><div class="ww-alert-actions"><a href="/admin/orders.html?unread=1" target="_blank" rel="noopener">View Orders</a><button type="button" id="ww-alert-sound">Enable sound</button><button type="button" id="ww-alert-dismiss">Dismiss</button></div>';
  const style=document.createElement('style');
  style.textContent='#ww-order-alert[hidden]{display:none!important}#ww-order-alert{position:fixed;z-index:2147483647;top:calc(14px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:min(440px,calc(100vw - 28px));box-sizing:border-box;padding:20px 16px;border:3px solid #d8b56a;border-radius:16px;background:#8b2926;color:#fff;font:16px/1.4 system-ui,sans-serif;box-shadow:0 8px 36px #0006;text-align:center}#ww-alert-title{display:block;font-size:clamp(22px,5vw,30px);font-weight:800;line-height:1.2}#ww-alert-detail{display:block;margin:9px 0 15px}#ww-order-alert .ww-alert-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}#ww-order-alert button,#ww-order-alert a{font:600 14px/1.3 system-ui,sans-serif;padding:9px 12px;border:1px solid #e3c99e;border-radius:8px;background:#fffdf8;color:#542522;text-decoration:none;cursor:pointer}#ww-order-alert a{background:#f8e1a5;color:#38260d}#ww-order-sound{font:600 12px system-ui,sans-serif;cursor:pointer}';
  document.head.append(style);document.body.append(host);
  const by=id=>document.getElementById(id);
  const alertSound=by('ww-alert-sound'),homeSound=by('ww-order-sound');
  function token(){
    try{const user=JSON.parse(localStorage.getItem('sveltia-cms.user')||'null');return user?.backendName==='github'&&typeof user.token==='string'&&user.token?user.token:null;}catch{return null;}
  }
  function display(count){
    const positive=Number.isSafeInteger(count)&&count>0;
    if(badge){badge.hidden=!positive;badge.textContent=positive?String(count):'';}
    if(link){link.classList.toggle('has-unread',positive);link.setAttribute('aria-label',positive?'Orders, '+count+' unread '+(count===1?'order':'orders'):'Orders');link.title=count===null?'Unread order count unavailable':'View customer orders';}
  }
  function soundLabel(){const enabled=sound&&audio?.state==='running';for(const b of [alertSound,homeSound])if(b){b.textContent=enabled?'Sound: On':'Enable order sound';b.setAttribute('aria-pressed',String(enabled));}}
  async function unlock(){
    if(!sound||!token())return false;
    try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;audio||=new C();if(audio.state!=='running')await audio.resume();soundLabel();return audio.state==='running';}catch{soundLabel();return false;}
  }
  function chime(){
    if(!sound||audio?.state!=='running')return;
    try{const t=audio.currentTime;[660,880,1046,880,1046].forEach((hz,i)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=hz;const start=t+i*.22;gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.32,start+.025);gain.gain.exponentialRampToValueAtTime(.001,start+.20);osc.connect(gain);gain.connect(audio.destination);osc.start(start);osc.stop(start+.21);});}catch{}
  }
  async function toggleSound(){
    if(sound&&audio?.state==='running'){sound=false;try{localStorage.setItem(soundKey,'0');}catch{}soundLabel();return;}
    sound=true;try{localStorage.setItem(soundKey,'1');}catch{}
    if(await unlock())chime();soundLabel();
  }
  if(alertSound)alertSound.onclick=toggleSound;if(homeSound)homeSound.onclick=toggleSound;
  by('ww-alert-dismiss').onclick=()=>{host.hidden=true;activeIds.clear();};
  document.addEventListener('pointerdown',()=>{if(sound&&audio?.state!=='running')unlock();},{passive:true});
  document.addEventListener('keydown',()=>{if(sound&&audio?.state!=='running')unlock();});
  function announce(unread){
    const ids=new Set(unread.map(o=>o.id).filter(x=>typeof x==='string'));
    for(const id of activeIds)if(!ids.has(id))activeIds.delete(id);
    const fresh=[...ids].filter(id=>!seen.has(id));
    if(fresh.length){
      for(const id of fresh){seen.add(id);activeIds.add(id);}
      try{sessionStorage.setItem(seenKey,JSON.stringify([...seen].slice(-500)));}catch{}
      host.hidden=false;chime();
    }
    if(!activeIds.size){host.hidden=true;return;}
    by('ww-alert-title').textContent=activeIds.size===1?'New order received!':activeIds.size+' new orders received!';
    by('ww-alert-detail').textContent=unread.length+' unread '+(unread.length===1?'customer order':'customer orders')+'. Review the order and verify payment.';
  }
  async function refresh(){
    const auth=token();
    if(auth!==currentToken){currentToken=auth;serial++;inFlight=null;display(null);host.hidden=true;activeIds.clear();}
    if(!auth){display(null);host.hidden=true;if(homeSound)homeSound.hidden=true;return;}
    if(homeSound)homeSound.hidden=false;soundLabel();
    if(document.hidden)return;
    if(inFlight)return inFlight;
    const generation=++serial;
    inFlight=(async()=>{
      try{
        const res=await fetch(endpoint,{cache:'no-store',headers:{Authorization:'Bearer '+auth},signal:AbortSignal.timeout(10000)});
        if(!res.ok)throw Error('Unavailable');
        const orders=await res.json();
        if(!Array.isArray(orders))throw Error('Invalid order list');
        if(generation===serial&&token()===auth){const unread=orders.filter(o=>o&&o.status!=='cancelled'&&!o.first_viewed_at);display(unread.length);announce(unread);}
      }catch{if(generation===serial&&token()===auth&&link)link.title='Order check temporarily unavailable; retrying';}
      finally{if(generation===serial)inFlight=null;}
    })();
    return inFlight;
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('hashchange',refresh);
  window.addEventListener('storage',e=>{if(e.key==='sveltia-cms.user'||e.key===null)refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(refresh,10000);
  refresh();
})();