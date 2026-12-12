import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse,availability,schema} from './discovery-worker.mjs';
const ids=["blueberry-lemon-tea","disposable-tea-bags-5-count","reusable-tea-bags","spiced-apple-harvest","farmhouse-pumpkin","citrus-sunrise-sugar-salt-scrub","espresso-glow","petal-peel-sensitive-citrus-rose-sugar-polish","lavender-dreams"];
for(const id of ids){
  const p=parse(readFileSync(new URL('../content/products/'+id+'.md',import.meta.url),'utf8'),id);
  assert.ok(p&&Number(p.price)>0&&p.description&&p.image_url.startsWith('https://wwbotanicals.org/images/'),id);
  assert.equal(availability(p,{[id]:2},true),'in_stock');
  assert.equal(availability(p,{[id]:0},true),'out_of_stock');
  assert.equal(availability(p,{},true),'unknown');
  assert.equal(availability(p,{[id]:2},false),'unknown');
  assert.equal(schema(p,'in_stock').offers.availability,'https://schema.org/InStock');
  assert.equal(schema(p,'unknown').offers.availability,undefined);
  assert.match(readFileSync(new URL('../sitemap.xml',import.meta.url),'utf8'),new RegExp('/discover/'+id+'\\.html'));
}
assert.equal(parse('---\nprice: $5\nvariants: []\n---','bad'),null);
console.log('Discovery products, prices, inventory states and sitemap verified.');
