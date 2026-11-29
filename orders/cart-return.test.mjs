import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
const source=readFileSync(new URL('../js/cart-return.js',import.meta.url),'utf8');
const saved=new Map();
function page(path,referrer='',storage=true){
 const location=new URL(path,'https://wwbotanicals.org');location.assign=v=>{location.destination=v};
 const links={'product-cart-link':{},'product-back':{},'continue-shopping':{}},window={};
 runInNewContext(source,{URL,URLSearchParams,location,window,document:{referrer,getElementById:id=>links[id]},sessionStorage:{setItem(k,v){if(!storage)throw Error();saved.set(k,v)},getItem(k){if(!storage)throw Error();return saved.get(k)}}});
 return {api:window.WWCartReturn,links,location};
}
const topical='/category.html?category=Topicals&page=2&item=cream';
const list=page(topical);list.api.rememberList(topical);
const p=page(list.api.productLink('cream',topical),'',false);p.api.rememberProduct();
assert.equal(p.links['product-back'].href,topical);
const cart=page(p.links['product-cart-link'].href,'',false);cart.api.restoreLink();
assert.equal(cart.links['continue-shopping'].href,topical);
p.api.goShopping();assert.equal(p.location.destination,topical);
const direct=page('/product.html?p=tea','',false);assert.equal(direct.api.rememberProduct('/category.html?category=Teas'),'/category.html?category=Teas');
const external=page('/cart.html?return=https%3A%2F%2Fevil.example%2Fcategory%3Fcategory%3DTopicals','',false);external.api.restoreLink();assert.equal(external.links['continue-shopping'].href,'/index.html');
const shop=page('/shop.html?category=Capsules&page=3');assert.equal(shop.api.safeList(shop.location.href),'/shop.html?category=Capsules&page=3');
for(const name of ['product','cart','category','shop','index']){
 const html=readFileSync(new URL('../'+name+'.html',import.meta.url),'utf8');
 for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim()&&!m[1].trim().startsWith('{'))new Script(m[1]);
}
console.log('Shopping return navigation: category, page, item, safe URL and no-storage fallback passed.');
