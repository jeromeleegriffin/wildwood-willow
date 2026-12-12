// Read-only discovery layer. Never creates orders or changes inventory.
const origin = "https://wwbotanicals.org";
const stockOrigin = "https://wildwood-willow-orders.jeromeleegriffin.workers.dev";
const brand = "Wildwood & Willow Botanicals";
const eligible = new Set(["blueberry-lemon-tea","disposable-tea-bags-5-count","reusable-tea-bags","spiced-apple-harvest","farmhouse-pumpkin","citrus-sunrise-sugar-salt-scrub","espresso-glow","petal-peel-sensitive-citrus-rose-sugar-polish","lavender-dreams"]);
const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function parse(text,slug) {
  const front=text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---(?:\s|$)/)?.[1];
  if(!front)return null;
  const data={}, lines=front.split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
    const m=/^([a-z_]+):[ \t]*(.*)$/.exec(lines[i]);if(!m)continue;
    let v=m[2].trim();
    if(/^[|>][-+]?$/.test(v)){
      const parts=[];while(i+1<lines.length&&/^\s+/.test(lines[i+1]))parts.push(lines[++i].trim());
      v=parts.join(" ");
    } else if(v.startsWith('"')){try{v=JSON.parse(v)}catch{return null}}
    else if(v.startsWith("'")&&v.endsWith("'"))v=v.slice(1,-1).replace(/''/g,"'");
    data[m[1]]=v;
  }
  if(data.variants!=="[]"||!data.title||!data.description||!["Teas","Topicals","Home"].includes(data.category))return null;
  const raw=String(data.price||"").replace(/^\$/,"");
  if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isFinite(Number(raw))||Number(raw)<=0)return null;
  const photo=data.image_full||data.image||data.image_thumb;
  if(!/^\/images\/[A-Za-z0-9._% -]+\.(?:jpe?g|png|webp)$/i.test(photo||""))return null;
  return {slug,title:data.title,description:data.description,image_url:new URL(photo,origin).href,price:Number(raw).toFixed(2),url:origin+"/product?p="+slug};
}
async function readProduct(env,slug){
  const r=await env.STORE.fetch(origin+"/content/products/"+slug+".md");
  if(!r.ok)return null;
  return parse(await r.text(),slug);
}
async function inventory(env,slugs){
  try{
    const u=new URL("/availability",stockOrigin);for(const slug of slugs)u.searchParams.append("product",slug);
    const r=await env.ORDERS.fetch(u,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(5000)});
    if(!r.ok)return {};
    return (await r.json()).available||{};
  }catch{return {}}
}
async function status(env){
  try{const r=await env.STORE.fetch(origin+"/content/settings/store-status.json");return r.ok&&(await r.json()).mode==="open"}catch{return false}
}
function availability(p,stock,open){
  const n=stock[p.slug];
  return !open?"unknown":Number.isInteger(n)&&n>=0?(n>0?"in_stock":"out_of_stock"):"unknown";
}
function schema(p,a){
  const offer={"@type":"Offer",price:p.price,priceCurrency:"USD",url:p.url};
  if(a!=="unknown")offer.availability="https://schema.org/"+(a==="in_stock"?"InStock":"OutOfStock");
  return {"@context":"https://schema.org","@type":"Product",name:p.title,description:p.description,image:p.image_url,sku:p.slug,brand:{"@type":"Brand",name:brand},offers:offer};
}
const ld = v=>JSON.stringify(v).replace(/</g,"\\u003c");
function setText(value){return {element(e){e.setInnerContent(value)}}}
function rewrite(response,p,a){
  const h=new Headers(response.headers);for(const k of ["content-length","content-encoding","etag","last-modified"])h.delete(k);
  h.set("Cache-Control","no-store");
  const rw=new HTMLRewriter()
    .on("title",setText(p.title+" | "+brand))
    .on('meta[name="description"]',{element(e){e.setAttribute("content",p.description.replace(/\s+/g," ").slice(0,160))}})
    .on("head",{element(e){e.prepend('<link id="product-canonical" rel="canonical" href="'+esc(p.url)+'"><script type="application/ld+json" id="server-product-schema">'+ld(schema(p,a))+'</script>',{html:true})}})
    .on("#product-title",setText(p.title))
    .on("#product-desc",setText(p.description))
    .on("#product-price",setText("$"+p.price))
    .on("#product-photo",{element(e){e.removeAttribute("hidden")}})
    .on("#product-img",{element(e){e.setAttribute("src",p.image_url);e.setAttribute("alt",p.title)}})
    .on("#ww-batch-status",{element(e){if(a!=="unknown"){e.removeAttribute("hidden");e.setInnerContent(a==="in_stock"?"Available":"Temporarily sold out")}}});
  return rw.transform(new Response(response.body,{status:response.status,headers:h}));
}
async function feed(env){
  const slugs=[...eligible];
  const [products,stock,open]=await Promise.all([Promise.all(slugs.map(s=>readProduct(env,s))),inventory(env,slugs),status(env)]);
  // A failed source must not silently erase the merchant's whole catalog.
  if(products.some(p=>!p))return new Response("Catalog temporarily unavailable; retry later.",{status:503,headers:{"Cache-Control":"no-store"}});
  const records=products.map(p=>({item_id:p.slug,title:p.title,description:p.description,url:p.url,brand,seller_name:brand,image_url:p.image_url,price:p.price+" USD",availability:availability(p,stock,open),target_countries:["US"],store_country:"US",is_eligible_search:true}));
  return new Response(records.map(x=>JSON.stringify(x)).join("\n")+"\n",{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
export default {async fetch(request,env){
  const u=new URL(request.url);
  if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405});
  if(u.pathname==="/merchant-feed.jsonl"){
    try{const r=await feed(env);return request.method==="HEAD"?new Response(null,{status:r.status,headers:r.headers}):r}catch{return new Response("Catalog temporarily unavailable.",{status:503})}
  }
  const upstream=new URL(u.pathname+u.search,origin);
  const original=await env.STORE.fetch(new Request(upstream,request));
  const slug=u.searchParams.get("p");
  if(request.method!=="GET"||!["/product","/product.html"].includes(u.pathname)||!eligible.has(slug)||u.searchParams.has("size")||(u.searchParams.get("type")||"products")!=="products"||!original.ok||!original.headers.get("content-type")?.includes("text/html"))return original;
  try{
    const [p,stock,open]=await Promise.all([readProduct(env,slug),inventory(env,[slug]),status(env)]);
    if(!p)return original;
    return rewrite(original,p,availability(p,stock,open));
  }catch{return original}
}};
export {parse,availability,schema};
