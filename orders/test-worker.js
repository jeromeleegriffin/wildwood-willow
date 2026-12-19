import {quoteItem} from './quote-guest-order.mjs';
import {sendOrderEmails} from './send-order-emails.mjs';
import {handleAdminInventory} from './admin-inventory.mjs';
import {expireInventoryHolds} from './expire-inventory-holds.mjs';
import {submitGuestOrder,lookupGuestOrder} from './submit-guest-order.mjs';

export default {
async scheduled(_event,env) {
  // A pause stops new orders. Holds already placed must still expire.
  await expireInventoryHolds(env.DB);
  await sendOrderEmails(env);
},
async fetch(req,env,ctx){const u=new URL(req.url),h={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'https://wwbotanicals.org','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, DELETE, OPTIONS','Vary':'Origin'};const out=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:h});if(req.method==='OPTIONS')return new Response(null,{status:204,headers:h});if(u.pathname==='/health')return out({ok:true,mode:env.REAL_CHECKOUT_ENABLED==='true'?'guest-and-test':'test-only',localPickup:true});
if (u.pathname === '/availability') {
  if (req.method !== 'GET') return out({error:'Method not allowed'},405);
  if (env.REAL_CHECKOUT_ENABLED !== 'true') return out({error:'Online ordering is currently paused.'},503);
  const slugs = Array.from(new Set(u.searchParams.getAll('product')));
  if (!slugs.length || slugs.length > 40 || slugs.some(slug=>!/^[a-z0-9_-]{1,100}$/.test(slug))) {
    return out({error:'Choose between 1 and 40 valid products.'},400);
  }
  try {
    const rows = await env.DB.prepare(
      'SELECT product_slug, on_hand-reserved AS available FROM inventory WHERE product_slug IN (' +
        slugs.map(()=>'?').join(',') + ')'
    ).bind(...slugs).all();
    return out({available:Object.fromEntries(rows.results.map(row=>[row.product_slug,row.available]))});
  } catch {
    return out({error:'Stock is temporarily unavailable.'},503);
  }
}
if (u.pathname === '/order-status') {
  if(req.method!=='POST')return out({error:'Method not allowed'},405);
  const origin=req.headers.get('Origin');
  if(origin&&origin!==h['Access-Control-Allow-Origin'])return out({error:'Origin not allowed'},403);
  const result=await lookupGuestOrder(req,env);
  return new Response(result.body,{status:result.status,headers:h});
}
if (u.pathname === '/checkout') {
  if (req.method !== 'POST') return out({error:'Method not allowed'},405);
  const origin = req.headers.get('Origin');
  if (origin && origin !== h['Access-Control-Allow-Origin']) return out({error:'Origin not allowed'},403);
  const result = await submitGuestOrder(req,env);
  if (result.status === 201 && ctx) ctx.waitUntil(sendOrderEmails(env));
  return new Response(result.body,{status:result.status,headers:h});
}
try{const token=req.headers.get('Authorization');if(!token?.startsWith('Bearer '))return out({error:'Login required'},401);const auth=await fetch('https://api.github.com/repos/jeromeleegriffin/wildwood-willow',{headers:{Authorization:token,'User-Agent':'Wildwood-Orders',Accept:'application/vnd.github+json'}});if(!auth.ok||!(await auth.json()).permissions?.push)return out({error:'Forbidden'},403);const db=env.DB;
if (u.pathname === '/inventory') return await handleAdminInventory(req,db,out);
if(u.pathname==='/test-orders'&&req.method==='GET')return out((await db.prepare('SELECT * FROM orders WHERE is_test=1 ORDER BY first_viewed_at IS NOT NULL,created_at DESC').all()).results);if(['/test-orders','/test-orders/quote'].includes(u.pathname)&&req.method==='POST'){const b=await req.json().catch(()=>null);const quoting=u.pathname.endsWith('/quote');const fail=message=>out({error:message},400);if(!b||typeof b!=='object'||Array.isArray(b))return fail('Invalid request');let id;if(!quoting){if(typeof b.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(b.requestId))return fail('Invalid request ID');id='TEST-'+b.requestId.toUpperCase();const existing=await db.prepare('SELECT * FROM orders WHERE id=? AND is_test=1').bind(id).first();if(existing)return out({order:existing,actual_charge_cents:0});}const clean=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';const name=clean(b.name,120),email=clean(b.email,200),phone=clean(b.phone,40),address=clean(b.address,500);if(!quoting&&(!name||!/^[^@\s]+@example\.com$/i.test(email)||!address||!['cashapp','venmo'].includes(b.method)))return fail('Use fictional customer details and an example.com email');if(!Array.isArray(b.items)||!b.items.length||b.items.length>40)return fail('Select products');const base='https://raw.githubusercontent.com/jeromeleegriffin/wildwood-willow/main/content/';const items=[];const seen=new Set();let subtotal=0;for(const item of b.items){if(!item||typeof item.slug!=='string'||!/^[a-z0-9_-]+$/i.test(item.slug)||seen.has(item.slug.toLowerCase())||!Number.isInteger(item.qty)||item.qty<1||item.qty>99)return fail('Invalid product or quantity');seen.add(item.slug.toLowerCase());let quoted;try{quoted=await quoteItem({slug:item.slug.toLowerCase(),qty:item.qty},fetch)}catch{return fail('Invalid or unavailable product size')}items.push(quoted);subtotal+=quoted.price_cents*item.qty}const fulfillment=b.fulfillment??'shipping';if(!['shipping','pickup'].includes(fulfillment))return fail('Choose shipping or pickup');let shipping=fulfillment==='pickup'?0:subtotal<=10000?800:0,discount=0;const coupon=clean(b.coupon||'',80).toUpperCase();if(coupon){const r=await fetch(base+'settings/coupons.json',{cache:'no-store'});if(!r.ok)return fail('Coupon unavailable');const matches=(await r.json()).coupons.filter(x=>String(x.code).toUpperCase()===coupon&&x.enabled===true);const x=matches[0];const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(matches.length!==1||(x.expires&&(!/^\d{4}-\d{2}-\d{2}$/.test(x.expires)||x.expires<today))||!Number.isFinite(Number(x.minimum||0))||Number(x.minimum||0)<0||subtotal<Number(x.minimum||0)*100)return fail('Coupon invalid, expired, or minimum not met');if(x.type==='shipping')shipping=0;else if(x.type==='percent'&&Number(x.amount)>0&&Number(x.amount)<=100)discount=Math.min(subtotal,Math.round(subtotal*Number(x.amount)/100));else if(x.type==='fixed'&&Number(x.amount)>0)discount=Math.min(subtotal,Math.round(Number(x.amount)*100));else return fail('Invalid coupon');if(!Number.isSafeInteger(discount)||discount<0)return fail('Invalid discount')}if(quoting)return out({subtotal_cents:subtotal,discount_cents:discount,shipping_cents:shipping,total_cents:subtotal+shipping-discount,actual_charge_cents:0});const total=subtotal+shipping-discount;await db.batch([db.prepare("INSERT OR IGNORE INTO orders(id,customer_name,email,phone,shipping_address,items_json,subtotal_cents,discount_cents,shipping_cents,total_cents,coupon,payment_method,fulfillment,is_test) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)").bind(id,name,email,phone,address,JSON.stringify(items),subtotal,discount,shipping,total,coupon||null,b.method,fulfillment),db.prepare("INSERT INTO order_events(order_id,status) SELECT id,'awaiting_payment' FROM orders WHERE id=? AND is_test=1 AND NOT EXISTS(SELECT 1 FROM order_events WHERE order_id=?)").bind(id,id)]);const saved=await db.prepare('SELECT * FROM orders WHERE id=? AND is_test=1').bind(id).first();return out({order:saved,actual_charge_cents:0},201)} 
const realOrders = u.pathname === '/orders' || u.pathname.startsWith('/orders/');
const orderRoute = u.pathname.replace(realOrders ? /^\/orders/ : /^\/test-orders/, '');
const orderFilter = realOrders ? 'is_test=0' : 'is_test=1';
if (u.pathname === '/orders' && req.method === 'GET') {
  return out((await db.prepare('SELECT id,customer_name,status,total_cents,created_at,first_viewed_at,fulfillment FROM orders WHERE is_test=0 ORDER BY first_viewed_at IS NOT NULL,created_at DESC').all()).results);
}
if ((realOrders || u.pathname.startsWith('/test-orders/')) && orderRoute === '/detail' && req.method === 'GET') {
  const id = u.searchParams.get('id');
  const order = await db.prepare('SELECT * FROM orders WHERE ' + orderFilter + ' AND id=?').bind(id).first();
  if (!order) return out({error:'Order not found'},404);
  const history = await db.prepare('SELECT status,created_at FROM order_events WHERE order_id=? ORDER BY id').bind(id).all();
  return out({order,history:history.results});
}
if ((realOrders || u.pathname.startsWith('/test-orders/')) && orderRoute === '/view' && req.method === 'POST') {
  const b = await req.json();
  const change = await db.prepare(
    'UPDATE orders SET first_viewed_at=CASE WHEN ?=1 THEN NULL ELSE COALESCE(first_viewed_at,CURRENT_TIMESTAMP) END WHERE ' + orderFilter + ' AND id=?'
  ).bind(b.unread===true?1:0,String(b.id)).run();
  return change.meta.changes ? out({ok:true}) : out({error:'Order not found'},404);
}
if ((realOrders || u.pathname.startsWith('/test-orders/')) && orderRoute === '/status' && req.method === 'POST') {
  const b = await req.json();
  const id = String(b.id);
  const existing = await db.prepare('SELECT fulfillment FROM orders WHERE '+orderFilter+' AND id=?').bind(id).first();
  if(!existing) return out({error:'Order not found'},404);
  if(b.status==='cancelled'){
    // Cancel and purge in one atomic batch; a racing payment confirmation cannot be deleted.
    const eligible=orderFilter+" AND id=? AND status IN ("+(realOrders?"'awaiting_payment','cancelled'":"'awaiting_payment','payment_confirmed','cancelled'")+")";
    const cancelled=orderFilter+" AND id=? AND status='cancelled'";
    const statements=[db.prepare("UPDATE orders SET status='cancelled' WHERE "+eligible).bind(id)];
    if(realOrders){
      statements.push(db.prepare("INSERT OR IGNORE INTO cancelled_order_ids(id) SELECT id FROM orders WHERE "+cancelled).bind(id));
      statements.push(db.prepare("DELETE FROM inventory_holds WHERE order_id IN (SELECT id FROM orders WHERE "+cancelled+")").bind(id));
      statements.push(db.prepare("DELETE FROM order_email_outbox WHERE order_id IN (SELECT id FROM orders WHERE "+cancelled+")").bind(id));
    }
    statements.push(db.prepare("DELETE FROM order_events WHERE order_id IN (SELECT id FROM orders WHERE "+cancelled+")").bind(id));
    statements.push(db.prepare("DELETE FROM orders WHERE "+cancelled).bind(id));
    const results=await db.batch(statements);
    return results.at(-1).meta.changes?out({ok:true,removed:true}):out({error:'Paid or completed orders cannot be cancelled and removed.'},409);
  }
  const pickup = existing.fulfillment==='pickup';
  if(b.status==='ready_for_pickup'){if(!pickup)return out({error:'Not a pickup order'},400);b.status='shipped';}
  else if(pickup && b.status==='shipped')return out({error:'Mark ready for pickup instead'},400);
  const transitions = {
    payment_confirmed:['awaiting_payment'], shipped:['payment_confirmed'],
    completed:['shipped'], cancelled: realOrders ? ['awaiting_payment'] : ['awaiting_payment','payment_confirmed']
  };
  if (typeof b.status !== 'string' || !Object.hasOwn(transitions,b.status)) return out({error:'Invalid transition'},400);
  const previous = transitions[b.status];
  const tracking = typeof b.tracking === 'string' ? b.tracking.trim() : '';
  if (b.status === 'shipped' && !pickup && (!tracking || tracking.length > 120)) return out({error:'Enter a tracking number up to 120 characters'},400);
  let eligible = orderFilter + ' AND id=? AND status IN (' + previous.map(()=>'?').join(',') + ')';
  if (realOrders && b.status === 'payment_confirmed') {
    eligible += " AND EXISTS (SELECT 1 FROM inventory_holds WHERE order_id=orders.id AND state='held')" +
      " AND NOT EXISTS (SELECT 1 FROM inventory_holds WHERE order_id=orders.id AND state='held' AND expires_at<=unixepoch())";
  }
  const [, change] = await db.batch([
    db.prepare('INSERT INTO order_events(order_id,status) SELECT id,? FROM orders WHERE ' + eligible).bind(b.status,id,...previous),
    db.prepare("UPDATE orders SET status=?,tracking_number=CASE WHEN ?='shipped' THEN ? ELSE tracking_number END,updated_at=CURRENT_TIMESTAMP WHERE " + eligible).bind(b.status,b.status,pickup?null:tracking,id,...previous)
  ]);
  return change.meta.changes ? out({ok:true}) : out({error:'Order changed or transition is unavailable. Refresh the order.'},409);
}
if(u.pathname==='/test-orders'&&req.method==='DELETE'){const b=await req.json();if(b.confirm!=='DELETE TEST ORDERS')return out({error:'Confirmation required'},400);const ids=typeof b.id==='string'?[b.id]:b.ids;if(b.all!==true&&(!Array.isArray(ids)||!ids.length||ids.length>50||ids.some(id=>typeof id!=='string'||!id.startsWith('TEST-'))))return out({error:'Select valid test orders'},400);const all=b.all===true;if(all&&(b.id!==undefined||b.ids!==undefined))return out({error:'Ambiguous selection'},400);const where=all?'is_test=1':'is_test=1 AND id IN ('+ids.map(()=>'?').join(',')+')';const bind=s=>all?db.prepare(s):db.prepare(s).bind(...ids);await db.batch([bind('DELETE FROM order_events WHERE order_id IN (SELECT id FROM orders WHERE '+where+')'),bind('DELETE FROM orders WHERE '+where)]);return out({ok:true})}return out({error:'Not found'},404)}catch{return out({error:'Request failed'},500)}}};
