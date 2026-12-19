import assert from 'node:assert/strict';

const storefront = 'https://wwbotanicals.org';
const worker = 'https://wildwood-willow-orders.jeromeleegriffin.workers.dev';

async function check(path, verify, method = 'GET') {
  await verify(await fetch(path, {method, signal:AbortSignal.timeout(15000), cache:'no-store'}));
}

async function verifyPage(path, pattern) {
  await check(storefront + path, async response => {
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), pattern, path);
  });
}

await Promise.all([
  verifyPage('/', /portrait-theme\.css\?v=10/),
  verifyPage('/admin/config.yml', /label: Phone Portrait Theme/),
  verifyPage('/admin/config.yml', /value: christmas/),
  verifyPage('/admin/config.yml', /value: purple-rain/),
  verifyPage('/admin/config.yml', /value: new-year/),
  verifyPage('/admin/config.yml', /value: valentine/),
  verifyPage('/admin/config.yml', /value: easter/),
  verifyPage('/admin/config.yml', /value: mothers-day/),
  verifyPage('/admin/config.yml', /value: memorial-day/),
  check(storefront+'/images/memorial-day-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,337748);}),
  check(storefront+'/images/mothers-day-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,199780);}),
  check(storefront+'/images/easter-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,349434);}),
  check(storefront+'/images/valentine-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,291534);}),
  check(storefront+'/images/new-year-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,488600);}),
  check(storefront+'/images/purple-rain-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,284938);}),
  check(storefront+'/images/christmas-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,110852);}),
  verifyPage('/css/portrait-theme.css?v=10', /orientation:portrait/),
  verifyPage('/js/portrait-theme.js?v=10', /portrait-theme\.json/),
  check(storefront+'/content/settings/portrait-theme.json',async response=>{assert.equal(response.status,200);assert.ok(['original','forest-gold','christmas','purple-rain','new-year','valentine','easter','mothers-day','memorial-day'].includes((await response.json()).theme));}),
  check(storefront+'/images/forest-gold-hd.webp',async response=>{assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/image\/webp/);assert.equal((await response.arrayBuffer()).byteLength,189542);}),
  verifyPage('/admin/', /href="orders\.html"/),
  verifyPage('/admin/', /id="ww-orders-count"/),
  verifyPage('/admin/order-notifications.js?v=2', /setInterval\(refresh,10000\)/),
  verifyPage('/admin/', /id="ww-order-sound"/),
  verifyPage('/admin/orders.html', /order-notifications\.js\?v=2/),
  verifyPage('/admin/inventory', /order-notifications\.js\?v=2/),
  verifyPage('/admin/test-order.html', /Test order saved/),
  verifyPage('/admin/orders.html', /Customer Orders/),
  verifyPage('/admin/orders.html', /id="count" class="badge"/),
  verifyPage('/admin/inventory', /Save quantity/),
  verifyPage('/admin/inventory', /Featured products/),
  verifyPage('/admin/inventory', /expectedOnHand:stock\?\.on_hand\?\?null/),
  verifyPage('/admin/', /Inventory Management/),
  verifyPage('/admin/config.yml', /name: quantity_available, widget: hidden/),
  verifyPage('/js/catalog.js', /function displayPrice/),
  verifyPage('/admin/config.yml', /name: id, widget: hidden/),
  verifyPage('/admin/', /\/admin\/size-ids\.js\?v=1/),
  verifyPage('/admin/size-ids.js', /registerEventListener/),
  verifyPage('/admin/', /initial-stock\.js\?v=1/),
  verifyPage('/admin/initial-stock.js?v=1', /expectedOnHand:null/),
  verifyPage('/admin/initial-stock.js?v=1', /Publish with inventory/),
  verifyPage('/product.html', /id="size-select"/),
  verifyPage('/product.html', /id="product-cart-link"/),
  verifyPage('/cart.html', /id="continue-shopping"/),
  verifyPage('/js/cart-return.js?v=4', /v4: preserve the browsing destination/),
  verifyPage('/cart', /cart-return\.js\?v=4/),
  verifyPage('/category?category=Topicals&page=2', /cart-return\.js\?v=4/),
  verifyPage('/product?p=herbal-foot-soak', /cart-return\.js\?v=4/),
  verifyPage('/cart.html', /Local pickup — /),
  verifyPage('/', /extra-product-cards/),
  verifyPage('/admin/config.yml', /Weekly Local Pickup/),
  check(worker + '/health', async response=>{assert.equal(response.status,200);assert.equal((await response.json()).localPickup,true);}),
  verifyPage('/cart.html', /id="review-order">Review Order/),
  verifyPage('/cart.html', /type="button" id="place-order">Place Order/),
  verifyPage('/cart.html', /id="checkout-unavailable"/),
  verifyPage('/cart', /id="recover-order-form"/),
  verifyPage('/cart', /id="clipboard-help"/),
  verifyPage('/cart', /View a previous order \/ Pay an unpaid order/),
  verifyPage('/js/pending-orders.js?v=4', /function paymentLink/),
  verifyPage('/cart', /pending-orders\.js\?v=4/),
  verifyPage('/cart', /id="copy-payment-amount"/),
  verifyPage('/admin/orders.html', /Mark ready for pickup/),
  verifyPage('/admin/orders.html', /Cancel & remove unpaid order/),
  verifyPage('/admin/test-order.html', /Store pickup/),
  ...['/inventory','/orders'].map(path => check(worker + path, async response => {
    assert.equal(response.status, 401, path);
    assert.deepEqual(await response.json(), {error:'Login required'});
  })),
  check(worker + '/test-orders', async response => {
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {error:'Login required'});
  }),
  check(storefront + '/oauth-proxy/worker.js', async response => {
    assert.ok([403, 404].includes(response.status), 'OAuth source must be inaccessible');
  })
]);
console.log('Live admin, inventory, checkout pause, and OAuth source protections passed.');

const statusResponse=await fetch(storefront+'/content/settings/store-status.json',{cache:'no-store'});
assert.equal(statusResponse.status,200);
const settings=await statusResponse.json();
assert.ok(['open','pause_orders','temporarily_closed'].includes(settings.mode));
const healthResponse=await fetch(worker+'/health',{cache:'no-store'});
assert.equal(healthResponse.status,200);
const health=await healthResponse.json();
assert.equal(health.ok,true);
assert.ok(['guest-and-test','test-only'].includes(health.mode));
const availability=await fetch(worker+'/availability?product=botanical-allergy-relief',{cache:'no-store'});
assert.equal(availability.status,health.mode==='guest-and-test'?200:503);
if(health.mode==='guest-and-test'){const stock=(await availability.json()).available;assert.ok(stock && typeof stock==='object');}
const invalid=await fetch(worker+'/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
assert.equal(invalid.status,health.mode==='guest-and-test'&&settings.mode==='open'?400:503);
console.log('Live checkout gate, availability and request validation passed without creating an order.');

const lookup=await fetch(worker+'/order-status',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(lookup.status,400);

for(const path of ['/admin/','/admin/orders.html']){const r=await fetch(storefront+path,{cache:'no-store'});assert.equal(r.status,200);assert.doesNotMatch(await r.text(),/href="test-order\.html"|New Test Order|Delete all test orders/);}
