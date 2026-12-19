(function(){
  const url='https://raw.githubusercontent.com/jeromeleegriffin/wildwood-willow/main/content/settings/local-pickup.json';
  async function load(){
    try {
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok)return null;
      const c=await response.json();
      if(typeof c.enabled!=='boolean'||typeof c.minimum!=='number'||!Number.isFinite(c.minimum)||c.minimum<0||c.minimum>10000||typeof c.announcement!=='string'||typeof c.instructions!=='string'||!Array.isArray(c.areas))return null;
      const ids=new Set();
      for(const a of c.areas){if(!a||!(/^[a-z0-9-]{1,30}$/).test(a.id)||ids.has(a.id)||typeof a.label!=='string'||!a.label.trim()||a.label.length>80||/[\x00-\x1f\x7f]/.test(a.label)||!/^\d{5}$/.test(a.zip)||typeof a.enabled!=='boolean')return null;ids.add(a.id);}
      return {...c,areas:c.areas.filter(a=>a.enabled)};
    }catch{return null;}
  }
  window.WWPickup={load};
})();
