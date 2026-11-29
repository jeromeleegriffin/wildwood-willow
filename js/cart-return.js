/* Return to the originating shopping list, including category and page. */
(() => {
  const key='ww-shopping-origin';
  function safeList(raw) {
    if(!raw)return null;
    try {
      const u=new URL(raw,location.origin);
      if(u.origin!==location.origin)return null;
      const path=u.pathname.replace(/\/$/,'').replace(/\.html$/,'');
      const cats=['Capsules','Tinctures','Teas','Topicals','Home','Services','All'];
      if(path===''||path==='/index')return '/index.html';
      if(path!=='/category'&&path!=='/shop')return null;
      const p=new URLSearchParams();
      const cat=cats.find(x=>x.toLowerCase()===(u.searchParams.get('category')||'').toLowerCase());
      if(cat)p.set('category',cat);
      if(path==='/shop'&&u.searchParams.get('mode')==='services')p.set('mode','services');
      const page=Number(u.searchParams.get('page'));
      if(Number.isSafeInteger(page)&&page>1&&page<=10000)p.set('page',String(page));
      const anchor=u.searchParams.get('item');
      if(/^[a-z0-9_-]{1,100}$/i.test(anchor||''))p.set('item',anchor);
      return path+'.html'+(p.size?'?'+p:'');
    }catch{return null;}
  }
  function read(){try{return safeList(sessionStorage.getItem(key));}catch{return null;}}
  function rememberList(raw){const url=safeList(raw);if(url)try{sessionStorage.setItem(key,url);}catch{}return url;}
  function origin(fallback){return safeList(new URLSearchParams(location.search).get('return'))||safeList(document.referrer)||read()||safeList(fallback)||'/index.html';}
  function productLink(slug,from){const url=safeList(from)||'/index.html';return '/product.html?'+new URLSearchParams({p:slug,type:'products',return:url});}
  function rememberProduct(fallback){
    const url=origin(fallback);
    rememberList(url);
    const cart=document.getElementById('product-cart-link');if(cart)cart.href='/cart.html?'+new URLSearchParams({return:url});
    const back=document.getElementById('product-back');if(back)back.href=url;
    return url;
  }
  function restoreLink(){const link=document.getElementById('continue-shopping');if(link)link.href=origin();}
  function goShopping(fallback){location.assign(rememberProduct(fallback));}
  window.WWCartReturn={safeList,rememberList,productLink,rememberProduct,restoreLink,goShopping};
})();
