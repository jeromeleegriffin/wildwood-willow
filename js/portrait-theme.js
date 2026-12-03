/* Theme choice is site-wide, but styling is restricted to narrow portrait homepages. */
(() => {
  'use strict';
  const root=document.documentElement;
  const key='data-ww-portrait-theme';
  let request=0;
  async function refresh(){
    const id=++request;
    try{
      const response=await fetch('/content/settings/portrait-theme.json',{cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(!response.ok)throw Error('Theme unavailable');
      const settings=await response.json();
      if(id!==request)return;
      if(['forest-gold','christmas','purple-rain','new-year','valentine','easter','mothers-day','memorial-day','independence-day','thanksgiving'].includes(settings.theme))root.setAttribute(key,settings.theme);
      else root.removeAttribute(key);
    }catch{
      if(id===request)root.removeAttribute(key);
    }
  }
  refresh();
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
})();
