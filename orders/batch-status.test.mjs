import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const context={window:{}};vm.runInNewContext(fs.readFileSync('js/catalog.js','utf8'),context);
const c=context.window.WWCatalog;
for(const [stock,label,kind] of [[0,'More Goodness to Come','waiting'],[1,'Fresh Batch Available!','available'],[12,'Fresh Batch Available!','available'],[null,'Availability not confirmed','unknown']]){
 const item={liveStock:stock,price:'$8',variants:[]};
 assert.equal(c.batchStatus(item),label);
 assert.equal(c.batchClass(item),kind);
 assert.equal(c.stock(item),stock);
 assert.equal(c.displayPrice(item),stock===0?'More Goodness to Come':'$8');
}
assert.equal(c.batchStatus({liveStock:3,variants:null}),'Availability not confirmed');
const p=fs.readFileSync('product.html','utf8');assert.match(p,/if \(stock === 0\) \{\s*addButton.disabled = true/);
assert.match(p,/stock === null \|\| stock === 0/);
console.log('Batch labels preserve stock and purchase restrictions.');
