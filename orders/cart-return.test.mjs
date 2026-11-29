import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
const source=readFileSync(new URL('../js/cart-return.js',import.meta.url),'utf8');
function page(path,referrer='',tab=new Map(),persist=new Map(),storage=true){
 const location=new URL(path,'https://wwbotanicals.org');location.assign=v=>{location.destination=v};
 const links={'product-cart-link':{},'product-back':{},'continue-shopping':{}},window={};
 const adapter=m=>({setItem(k,v){if(!storage)throw Error();m.set(k,v)},getItem(k){if(!storage)throw Error();return m.get(k)}});
 runInNewContext(source,{URL,URLSearchParams,location,window,document:{referrer,getElementById:id=>links[id]},sessionStorage:adapter(tab),localStorage:adapter(persist)});
 return {api:window.WWCartReturn,links,location};
}
const topical='/category?category=Topicals&page=2&item=cream';
const list=page(topical);list.api.rememberList(topical);
const p=page(list.api.productLink('cream',topical));p.api.rememberProduct();
assert.equal(p.links['product-back'].href,topical);
const cart=page(p.links['product-cart-link'].href,'',new Map(),new Map(),false);cart.api.restoreLink();
assert.equal(cart.links['continue-shopping'].href,topical);
p.api.goShopping();assert.equal(p.location.destination,topical);
const direct=page('/product?p=tea');assert.equal(direct.api.rememberProduct('/category?category=Teas'),'/category?category=Teas');
const legacy=page('/cart','https://wwbotanicals.org/product?p=cream');legacy.api.restoreLink([{slug:'cream',category:'Topicals'}]);assert.equal(legacy.links['continue-shopping'].href,'/category?category=Topicals&item=cream');
const fromHome=page('/cart','https://wwbotanicals.org/');fromHome.api.restoreLink([{slug:'cream',shoppingOrigin:topical}]);assert.equal(fromHome.links['continue-shopping'].href,topical);
const persisted=new Map();page(topical,'',new Map(),persisted).api.rememberList(topical);
const newTab=page('/cart','',new Map(),persisted);newTab.api.restoreLink();assert.equal(newTab.links['continue-shopping'].href,topical);
const external=page('/cart?return=https%3A%2F%2Fevil.example%2Fcategory%3Fcategory%3DTopicals','',new Map(),new Map(),false);external.api.restoreLink();assert.equal(external.links['continue-shopping'].href,'/shop');
const shop=page('/shop.html?category=Capsules&page=3');assert.equal(shop.api.safeList(shop.location.href),'/shop?category=Capsules&page=3');
for(const name of ['product','cart','category','shop','index']){
 const html=readFileSync(new URL('../'+name+'.html',import.meta.url),'utf8');
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim()&&!m[1].trim().startsWith('{'))new Script(m[1]);
}
console.log('Return navigation passed: exact category/page, canonical URLs, existing carts, cross-tab storage, blocked storage, and safe fallback.');
