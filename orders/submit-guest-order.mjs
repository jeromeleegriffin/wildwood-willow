import {isGuestCheckoutOpen, validateGuestCheckout} from './guest-checkout.mjs';
import {quoteGuestOrder, QuoteError} from './quote-guest-order.mjs';
import {savePendingOrder} from './save-pending-order.mjs';

const bodyLimit = 16 * 1024;
const holdSeconds = 30 * 60;

async function readBody(request) {
  if (!request.body) throw new TypeError('Enter checkout details.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let size = 0;
  let text = '';
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > bodyLimit) throw new TypeError('Checkout details are too large.');
      text += decoder.decode(value,{stream:true});
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function findOrder(db,id) {
  return db.prepare(`
    SELECT id, status, items_json, customer_name, email, phone, shipping_address,
      payment_method, fulfillment, coupon, subtotal_cents, shipping_cents, discount_cents, tax_cents, total_cents,
      (SELECT MIN(expires_at) FROM inventory_holds WHERE order_id = orders.id) AS expires_at
    FROM orders WHERE id = ? AND is_test = 0
  `).bind(id).first();
}

function pickupLabel(order) { return order.fulfillment === "pickup" ? ((order.pickup_address ?? order.shipping_address)?.match(/^pickup:[a-z0-9-]+:(.+)$/)?.[1] || "Local pickup") : undefined; }
function receipt(order) {
  return {
    id:order.id,paymentMethod:order.payment_method,status:order.fulfillment==='pickup'&&order.status==='shipped'?'ready_for_pickup':order.status,fulfillment:order.fulfillment,pickupLabel:pickupLabel(order),subtotalCents:order.subtotal_cents,
    discountCents:order.discount_cents,shippingCents:order.shipping_cents,
    taxCents:order.tax_cents,totalCents:order.total_cents,holdExpiresAt:order.expires_at
  };
}

function sameSubmission(saved, input) {
  const items = JSON.parse(saved.items_json);
  return saved.customer_name === input.customerName && saved.email === input.email &&
    saved.phone === input.phone && (input.fulfillment === "pickup" ? saved.shipping_address?.startsWith("pickup:"+input.pickupArea+":") : saved.shipping_address === input.shippingAddress) &&
    saved.payment_method === input.paymentMethod && saved.fulfillment === input.fulfillment && saved.coupon === input.coupon &&
    items.length === input.items.length &&
    items.every((item,index) => item.slug === input.items[index].slug && item.qty === input.items[index].qty);
}

function response(body, status) {
  return Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
}

function replay(saved, input) {
  if (!sameSubmission(saved,input)) return response({error:'This checkout was already submitted with different details.'},409);
  return response({order:receipt(saved)},200);
}

export async function submitGuestOrder(request, env, {fetchCatalog = fetch, date = new Date()} = {}) {
  if (!await isGuestCheckoutOpen(env,fetchCatalog)) {
    return response({error:'Online ordering is currently paused.'},503);
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) {
    return response({error:'Send checkout details as JSON.'},415);
  }
  let body;
  try {
    body = await readBody(request);
  } catch {
    return response({error:'Enter valid checkout details under 16 KB.'},400);
  }
  let input;
  try {
    input = validateGuestCheckout(body);
  } catch (error) {
    return response({error:error.message},400);
  }
  const expectedTotalCents = body.expectedTotalCents;
  if (!Number.isSafeInteger(expectedTotalCents) || expectedTotalCents < 0) {
    return response({error:'Refresh your cart and review the total before placing an order.'},400);
  }
  const id = 'ORDER-' + input.requestId.toUpperCase();
  try {
    const saved = await findOrder(env.DB,id);
    if (saved) return replay(saved,input);
    const quote = await quoteGuestOrder(input,{date,fetchCatalog});
    if (expectedTotalCents !== quote.totalCents) {
      return response({code:'TOTAL_CHANGED',taxCents:quote.taxCents,totalCents:quote.totalCents,error:'The order total changed. Review the refreshed cart and submit again.'},409);
    }
    const expires = Math.floor(date.getTime()/1000) + holdSeconds;
    try {
      await savePendingOrder(env.DB,{...input,...quote,id},expires);
    } catch (error) {
      const concurrent = await findOrder(env.DB,id);
      if (concurrent) return replay(concurrent,input);
      if (String(error?.message).includes('Order was cancelled')) return response({error:'This order was cancelled. Start a new checkout.'},409);
      if (String(error?.message).includes('Insufficient or unconfirmed stock')) {
        return response({error:'Stock changed. Review the quantities in your cart.'},409);
      }
      throw error;
    }
    return response({order:{
      id,status:'awaiting_payment',paymentMethod:input.paymentMethod,fulfillment:input.fulfillment,pickupLabel:quote.pickupLabel,subtotalCents:quote.subtotalCents,
      discountCents:quote.discountCents,shippingCents:quote.shippingCents,
      taxCents:quote.taxCents,totalCents:quote.totalCents,holdExpiresAt:expires
    }},201);
  } catch (error) {
    if (error instanceof QuoteError) return response({error:error.message},422);
    return response({error:'Checkout is temporarily unavailable. Try again.'},503);
  }
}

// A random, unguessable order ID is a read-only capability. Never return customer details.
export async function lookupGuestOrder(request,env) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return response({error:'Send order number as JSON.'},415);
  let body;
  try{body=await readBody(request);}catch{return response({error:'Invalid order number.'},400);}
  const id=typeof body?.id==='string'?body.id.trim().toUpperCase():'';
  if(!/^ORDER-[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/.test(id))return response({error:'Enter your full order number.'},400);
  try{
    const row=await env.DB.prepare(`SELECT id,status,payment_method,fulfillment,CASE WHEN fulfillment='pickup' THEN shipping_address ELSE NULL END AS pickup_address,subtotal_cents,shipping_cents,discount_cents,tax_cents,total_cents,(SELECT MIN(expires_at) FROM inventory_holds WHERE order_id=orders.id) AS expires_at FROM orders WHERE id=? AND is_test=0`).bind(id).first();
    if(!row)return response({error:'Order not found. Check your order number.'},404);
    return response({order:receipt(row)},200);
  }catch{return response({error:'Order status temporarily unavailable.'},503);}
}
