/* Remember the last product in this tab, without changing cart contents. */
(() => {
  const key='ww-last-product';
  function validProduct(raw) {
    if(!raw)return null;
    try {
      const u=new URL(raw,location.origin);
      if(u.origin!==location.origin || !/^\/product(?:\.html)?\/?$/.test(u.pathname))return null;
      const slug=u.searchParams.get('p');
      if(!/^[a-z0-9_-]{1,100}$/i.test(slug||'') || (u.searchParams.get('type')||'products')!=='products')return null;
      const [base,legacySize]=slug.split('__size__');
      const params=new URLSearchParams({p:base,type:'products'});
      const size=u.searchParams.get('size')||legacySize;
      if(size&&/^[a-z0-9][a-z0-9-]{0,23}$/.test(size))params.set('size',size);
      return '/product.html?'+params.toString();
    } catch {return null;}
  }
  function rememberProduct(selected) {
    let url=validProduct(location.href);
    if(!url)return;
    if(selected && /^[a-z0-9_-]{1,100}$/i.test(selected)){
      const u=new URL(url,location.origin);
      if(selected.split('__size__')[0]===u.searchParams.get('p').split('__size__')[0]){
        const size=selected.split('__size__')[1];
        if(size)u.searchParams.set('size',size);else u.searchParams.delete('size');
        url=u.pathname+u.search;
      }
    }
    try{sessionStorage.setItem(key,url);}catch{}
    const link=document.getElementById('product-cart-link');
    if(link)link.href='/cart.html?'+new URLSearchParams({return:url});
  }
  function restoreLink(){
    let saved;
    try{saved=sessionStorage.getItem(key);}catch{}
    const explicit=new URLSearchParams(location.search).get('return');
    const url=validProduct(explicit)||validProduct(document.referrer)||validProduct(saved)||'/index.html';
    const link=document.getElementById('continue-shopping');
    if(link)link.href=url;
  }
  window.WWCartReturn={rememberProduct,restoreLink};
})();
