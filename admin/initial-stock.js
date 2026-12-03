/* New product inventory only. Existing inventory is never overwritten. */
(() => {
  'use strict';
  const endpoint='https://wildwood-willow-orders.jeromeleegriffin.workers.dev/inventory';
  const drafts=new Map();
  const key='ww-initial-stock-pending-v1';
  let running=false, pending=null;
  try{const saved=JSON.parse(sessionStorage.getItem(key)||'null');if(saved?.expires>Date.now()&&Array.isArray(saved.items))pending=saved;else sessionStorage.removeItem(key);}catch{}
  function store(value){pending=value;try{if(value)sessionStorage.setItem(key,JSON.stringify(value));else sessionStorage.removeItem(key);}catch{}}
  function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
  function notify(text,retry=false){
    let box=document.getElementById('ww-stock-notice');
    if(!box){
      box=el('aside');box.id='ww-stock-notice';box.setAttribute('role','status');
      box.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;max-width:540px;margin:auto;z-index:2147483646;background:#fffdf8;color:#263420;border:2px solid #637e4c;border-radius:12px;padding:14px;box-shadow:0 4px 20px #0003;font:15px/1.5 system-ui,sans-serif';
      document.body.append(box);
    }
    const p=el('div',text), actions=el('div');actions.style.cssText='display:flex;gap:8px;margin-top:8px;flex-wrap:wrap';
    if(retry){const b=el('button','Retry inventory');b.type='button';b.onclick=()=>void sync();actions.append(b);}
    const link=el('a','Inventory Management');link.href='/admin/inventory.html';link.style.color='#314a2c';link.target='_blank';link.rel='noopener';actions.append(link);
    const close=el('button','Dismiss');close.type='button';close.onclick=()=>box.remove();actions.append(close);box.replaceChildren(p,actions);
  }
  function productRows(entry){
    const slug=entry.get('slug');
    if(typeof slug!=='string'||!/^[a-z0-9_-]{1,100}$/.test(slug))throw Error('Use a valid product URL name before publishing.');
    const data=entry.get('data'), rows=data.get('variants');
    const variants=rows?.toJS?.()||[];
    const title=String(data.get('title')||slug);
    if(!Array.isArray(variants))throw Error('Invalid product sizes.');
    const items=variants.length?variants.map(v=>{
      if(!/^[a-z0-9][a-z0-9-]{0,23}$/.test(v.id||''))throw Error('Save a valid size name before publishing.');
      return {slug:slug+'__size__'+v.id,label:String(v.size)};
    }):[{slug,label:'Standard product'}];
    if(new Set(items.map(x=>x.slug)).size!==items.length||items.some(x=>x.slug.length>100))throw Error('Product or size URL is too long or duplicated.');
    return {slug,title,items};
  }
  function askCounts(product){
    return new Promise((resolve,reject)=>{
      const dialog=el('dialog');dialog.setAttribute('aria-labelledby','ww-initial-stock-title');
      dialog.style.cssText='width:min(92vw,480px);max-height:85dvh;overflow:auto;background:#fffdf8;color:#263420;border:1px solid #b8c6ab;border-radius:16px;padding:20px;box-shadow:0 8px 40px #0004;font:16px/1.5 system-ui,sans-serif';
      const style=el('style','dialog#ww-initial-stock::backdrop{background:#172416a8} #ww-initial-stock input,#ww-initial-stock button{font:inherit;min-height:44px;border-radius:8px;border:1px solid #91a186;padding:8px 12px} #ww-initial-stock input{width:100%;box-sizing:border-box;color:#263420;background:white} #ww-initial-stock button{cursor:pointer;background:#3e4f32;color:white} #ww-initial-stock button.secondary{background:white;color:#314a2c}');
      dialog.id='ww-initial-stock';const heading=el('h2','Initial quantity on hand');heading.id='ww-initial-stock-title';heading.style.margin='0 0 6px';
      const form=el('form');const desc=el('p',product.title+' · Enter the starting physical stock. Enter 0 if sold out. After publishing, use Inventory Management for changes.');
      form.append(heading,desc);
      const inputs=product.items.map((item,i)=>{
        const label=el('label',product.items.length===1&&item.label==='Standard product'?'On hand':item.label+' · On hand');
        label.style.cssText='display:block;font-weight:600;margin:12px 0 5px';const input=el('input');input.id='ww-initial-count-'+i;label.htmlFor=input.id;Object.assign(input,{type:'number',inputMode:'numeric',min:'0',max:'9999',step:'1',required:true,placeholder:'Enter quantity'});form.append(label,input);return input;
      });
      const actions=el('div');actions.style.cssText='display:flex;gap:8px;margin-top:18px;flex-wrap:wrap';const cancel=el('button','Cancel');cancel.className='secondary';cancel.type='button';const save=el('button','Publish with inventory');save.type='submit';actions.append(cancel,save);form.append(actions);dialog.append(style,form);document.body.append(dialog);
      function finish(value,error){dialog.close();dialog.remove();if(error)reject(error);else resolve(value);}
      cancel.onclick=()=>finish(null,Error('Publishing cancelled. Your product changes are still in the editor.'));
      dialog.addEventListener('cancel',event=>{event.preventDefault();cancel.onclick();});
      form.onsubmit=event=>{event.preventDefault();if(!form.reportValidity())return;const counts=inputs.map(x=>x.valueAsNumber);if(counts.some(x=>!Number.isInteger(x)||x<0||x>9999))return;finish(product.items.map((item,i)=>({...item,onHand:counts[i]})));};
      dialog.showModal();inputs[0]?.focus();
    });
  }
  async function request(payload){
    const user=JSON.parse(localStorage.getItem('sveltia-cms.user')||'null');
    if(user?.backendName!=='github'||!user.token)throw Error('Sign in to the administrator panel again.');
    const response=await fetch(endpoint,{method:payload?'POST':'GET',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+user.token,...(payload?{'Content-Type':'application/json'}:{})},body:payload?JSON.stringify(payload):undefined});
    const data=await response.json();return {status:response.status,ok:response.ok,data};
  }
  async function sync(){
    if(running||!pending)return;
    if(pending.expires<=Date.now()){store(null);notify('Starting stock was not confirmed. Enter the current quantities in Inventory Management.');return;}
    running=true;notify('Product published. Setting starting inventory…');
    let preserved=0;
    try{
      for(const item of [...pending.items]){
        let result;
        for(let attempt=0;attempt<3;attempt++){
          try{result=await request({slug:item.slug,onHand:item.onHand,expectedOnHand:null});}catch(error){if(attempt===2)throw error;}
          if(result?.ok||result?.status===409||result&&![404,503,429,502,504].includes(result.status))break;
          if(attempt<2)await new Promise(r=>setTimeout(r,1200*(attempt+1)));
        }
        if(result?.status===409){
          // A prior save or another administrator already created this row. Never reset it.
          const existing=await request();
          if(!existing.ok||!existing.data.inventory?.some(x=>x.product_slug===item.slug))throw Error('Inventory conflict. Refresh Inventory Management.');
          preserved++;
        }else if(!result?.ok||result.data.ok!==true)throw Error(result?.data.error||'Inventory could not be confirmed.');
        store({...pending,items:pending.items.filter(x=>x.slug!==item.slug)});
      }
      const title=pending.title;store(null);
      notify(preserved?'Published '+title+'. Existing stock was preserved; new stock records were saved. Check Inventory Management for current counts.':'Published '+title+' and saved starting inventory to the live store.');
    }catch(error){notify('Product published, but some starting quantities could not be confirmed: '+error.message+' Retry inventory or enter the remaining counts in Inventory Management.',true);}
    finally{running=false;}
  }
  CMS.registerEventListener({name:'preSave',handler:async({entry})=>{
    if(entry.get('collection')!=='products')return;
    if(entry.get('newRecord')!==true){drafts.delete(entry.get('slug'));return;}
    if(running||pending)throw Error('Finish the previous product’s inventory update in Inventory Management or retry it first.');
    const product=productRows(entry);drafts.delete(product.slug);
    const items=await askCounts(product);drafts.set(product.slug,{...product,items});
  }});
  CMS.registerEventListener({name:'postSave',handler:({entry})=>{
    if(entry.get('collection')!=='products')return;
    const slug=entry.get('slug'), draft=drafts.get(slug);
    if(!draft)return;
    drafts.delete(slug);
    // Only a successfully published product can initialize inventory.
    store({title:draft.title,items:draft.items,expires:Date.now()+3600000});void sync();
  }});
  if(pending)notify('A previous product has starting quantities waiting to be confirmed.',true);
})();
