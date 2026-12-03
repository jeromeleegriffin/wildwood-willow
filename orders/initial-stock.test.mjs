import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../admin/initial-stock.js',import.meta.url),'utf8');
class E {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.value='';}
 append(...a){for(const x of a){x.parent=this;this.children.push(x)}}
 replaceChildren(...a){this.children=[];this.append(...a)}
 setAttribute(k,v){this[k]=v} remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this)}
 showModal(){} close(){} focus(){} reportValidity(){return true}
 addEventListener(k,v){this[k]=v} get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
}
const hooks={},body=new E('body'),walk=e=>[e,...e.children.flatMap(walk)],doc={body,createElement:t=>new E(t),getElementById:id=>walk(body).find(e=>e.id===id)};
const session=new Map(),records=new Map(),posts=[];
const sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)};
const fetch=async(u,o)=>{
 if(o.method==='POST'){const p=JSON.parse(o.body);posts.push(p);if(records.has(p.slug))return {status:409,ok:false,json:async()=>({error:'conflict'})};records.set(p.slug,p.onHand);return {status:200,ok:true,json:async()=>({ok:true})}}
 return {status:200,ok:true,json:async()=>({inventory:[...records].map(([product_slug,on_hand])=>({product_slug,on_hand}))})};
};
new Function('CMS','document','sessionStorage','localStorage','fetch','AbortSignal',source)({registerEventListener:({name,handler})=>hooks[name]=handler},doc,sessionStorage,{getItem:()=>JSON.stringify({backendName:'github',token:'test'})},fetch,{timeout:()=>undefined});
const entry=(slug,newRecord,variants=[])=>({get:k=>({collection:'products',slug,newRecord,data:{get:k=>k==='variants'?{toJS:()=>variants}:slug}}[k])});
const flush=async()=>{for(let i=0;i<80;i++)await Promise.resolve()};
const fill=async(e,counts)=>{const p=hooks.preSave({entry:e});counts.forEach((n,i)=>doc.getElementById('ww-initial-count-'+i).value=String(n));walk(body).find(x=>x.tag==='form').onsubmit({preventDefault(){}});await p;};
await hooks.preSave({entry:entry('existing',false)});assert.ok(!doc.getElementById('ww-initial-stock'));
const e=entry('tea',true);await fill(e,[7]);assert.equal(posts.length,0);hooks.postSave({entry:e});await flush();assert.equal(records.get('tea'),7);assert.equal(posts[0].expectedOnHand,null);
const v=entry('salve',true,[{id:'small',size:'Small'},{id:'large',size:'Large'}]);records.set('salve__size__small',8);await fill(v,[2,0]);hooks.postSave({entry:v});await flush();assert.equal(records.get('salve__size__small'),8);assert.equal(records.get('salve__size__large'),0);assert.equal(session.size,0);
const z=hooks.preSave({entry:entry('cancelled',true)});walk(body).find(x=>x.tag==='button'&&x.textContent==='Cancel').onclick();await assert.rejects(z);assert.ok(!records.has('cancelled'));
const stale=entry('stale',true);await fill(stale,[4]);await hooks.preSave({entry:entry('stale',false)});hooks.postSave({entry:entry('stale',false)});await flush();assert.ok(!records.has('stale'));
console.log('Initial inventory: new products only, post-publish write, sizes, zero, conflict safety, cancellation and stale drafts passed.');
