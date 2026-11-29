/* v4: preserve the browsing destination through redirects, refreshes and older carts. */
(() => {
  const key='ww-shopping-origin';
  function safeList(raw) {
    if(!raw)return null;
    try {
      const u=new URL(raw,location.origin);
      if(u.origin!==location.origin)return null;
      const path=u.pathname.replace(/\/$/,'').replace(/\.html$/,'');
      const cats=['Capsules','Tinctures','Teas','Topicals','Home','Services','All'];
      if(path===''||path==='/index')return '/';
      if(path!=='/category'&&path!=='/shop')return null;
      const p=new URLSearchParams();
      const cat=cats.find(x=>x.toLowerCase()===(u.searchParams.get('category')||'').toLowerCase());
      if(cat)p.set('category',cat);
      if(path==='/shop'&&u.searchParams.get('mode')==='services')p.set('mode','services');
      const page=Number(u.searchParams.get('page'));
      if(Number.isSafeInteger(page)&&page>1&&page<=10000)p.set('page',String(page));
      const anchor=u.searchParams.get('item');
      if(/^[a-z0-9_-]{1,100}$/i.test(anchor||''))p.set('item',anchor);
      return path+(p.size?'?'+p:'');
    }catch{return null;}
  }
  function read(storage){try{return safeList(storage.getItem(key));}catch{return null;}}
  function rememberList(raw){
    const url=safeList(raw);if(!url)return null;
    try{sessionStorage.setItem(key,url);}catch{}
    try{localStorage.setItem(key,url);}catch{}
    return url;
  }
  function categoryFor(item){
    if(!item?.category)return null;
    const p=new URLSearchParams({category:item.category});
    if(item.slug)p.set('item',String(item.slug).split('__size__')[0]);
    return safeList('/category?'+p);
  }
  function origin(fallback,items=[]){
    const explicit=safeList(new URLSearchParams(location.search).get('return'));
    const ref=safeList(document.referrer);
    if(explicit)return explicit;
    if(ref&&ref!=='/')return ref;
    const tab=read(sessionStorage);
    const storedItem=[...items].reverse().map(i=>safeList(i.shoppingOrigin)).find(Boolean);
    const inferred=[...items].reverse().map(categoryFor).find(Boolean);
    return [tab,storedItem,read(localStorage),safeList(fallback),inferred].find(u=>u&&u!=='/')
      ||ref||tab||storedItem||safeList(fallback)||inferred||'/shop';
  }
  function productLink(slug,from){return '/product?'+new URLSearchParams({p:slug,type:'products',return:safeList(from)||'/'});}
  function rememberProduct(fallback){
    const url=origin(fallback);rememberList(url);
    const cart=document.getElementById('product-cart-link');if(cart)cart.href='/cart?'+new URLSearchParams({return:url});
    const back=document.getElementById('product-back');if(back)back.href=url;
    return url;
  }
  function restoreLink(items=[],fallback){
    const url=origin(fallback,items);
    const link=document.getElementById('continue-shopping');if(link)link.href=url;
    return url;
  }
  function goShopping(fallback){location.assign(rememberProduct(fallback));}
  window.WWCartReturn={safeList,rememberList,productLink,rememberProduct,restoreLink,goShopping,categoryFor};
})();
