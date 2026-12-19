/* Wildwood & Willow reversible availability controls.
   Admin edits /content/settings/store-status.json; never removes content. */
(() => {
  'use strict';
  const settingsUrl = '/content/settings/store-status.json';
  const messengerDefault = 'https://m.me/WildwoodandWillowBotanicals';
  let messengerAddress = messengerDefault;
  let messengerLoad = null;
  function validMessengerAddress(value) {
    if (typeof value !== 'string' || !/^https:\/\/m[.]me\/[A-Za-z0-9._-]+\/?$/.test(value)) return null;
    return value;
  }
  function applyMessengerAddress() {
    document.querySelectorAll('a[data-ww-messenger]').forEach(link => {
      link.href = messengerAddress;
    });
  }
  async function loadMessengerAddress() {
    if (messengerLoad) return messengerLoad;
    messengerLoad = (async () => {
      const path = '/content/settings/messenger-contact.json';
      try {
        const api = 'https://api.github.com/repos/jeromeleegriffin/wildwood-willow/contents' + path + '?ref=main&fresh=' + Date.now();
        const res = await fetch(api, {cache:'no-store',headers:{'Accept':'application/vnd.github+json'}});
        if (!res.ok) throw new Error('Messenger settings unavailable');
        const data = await res.json();
        if (data.encoding !== 'base64' || !data.content) throw new Error('Invalid Messenger settings');
        const bytes = Uint8Array.from(atob(data.content), c => c.charCodeAt(0));
        const address = validMessengerAddress(JSON.parse(new TextDecoder().decode(bytes)).messenger_url);
        if (!address) throw new Error('Invalid Messenger address');
        messengerAddress = address;
      } catch (error) {
        try {
          const res = await fetch(path + '?fresh=' + Date.now(), {cache:'no-store'});
          if (res.ok) {
            const address = validMessengerAddress((await res.json()).messenger_url);
            if (address) messengerAddress = address;
          }
        } catch (fallbackError) { /* Keep the last known good address. */ }
      }
      applyMessengerAddress();
    })();
    try { return await messengerLoad; }
    finally { messengerLoad = null; }
  }
  function refreshMessengerLinks() {
    if (document.querySelector('a[data-ww-messenger]')) loadMessengerAddress();
  }
  const defaults = {
    mode: 'open',
    closed_title: "We'll Be Back Soon",
    closed_message: 'Wildwood & Willow Botanicals is temporarily unavailable. Please check back soon.',
    orders_message: 'Online ordering is temporarily paused. You can still browse products and services.'
  };
  let state = {...defaults};
  let ready = false;
  let promise = null;
  const previewKey = 'ww-admin-preview-until';
  function previewActive() {
    try {
      const expires = Number(sessionStorage.getItem(previewKey) || 0);
      if (!expires || expires <= Date.now()) {
        sessionStorage.removeItem(previewKey);
        return false;
      }
      return true;
    } catch (error) { return false; }
  }
  function stopPreview() {
    try { sessionStorage.removeItem(previewKey); } catch (error) {}
    location.reload();
  }
  function showPreviewBar() {
    if (document.getElementById('ww-admin-preview-bar')) return;
    addStyles();
    const bar = document.createElement('div');
    bar.id = 'ww-admin-preview-bar';
    bar.setAttribute('role', 'status');
    const status = document.createElement('span');
    status.textContent = 'ADMIN PREVIEW · Site is closed to visitors';
    const back = document.createElement('a');
    back.href = '/admin/';
    back.textContent = 'Admin';
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.textContent = 'Exit preview';
    exit.addEventListener('click', stopPreview);
    bar.append(status, back, exit);
    document.body.append(bar);
  }
  function disableOrderingButtons() {
    document.querySelectorAll('.add-btn, .checkout-btn').forEach(button => {
      button.disabled = true;
      button.classList.add('ww-order-disabled');
      button.setAttribute('aria-disabled', 'true');
      button.title = 'Ordering unavailable while the website is temporarily closed';
    });
  }

  const addStyles = () => {
    if (document.getElementById('ww-store-availability-css')) return;
    const style = document.createElement('style');
    style.id = 'ww-store-availability-css';
    style.textContent = `
      #ww-closed-overlay {
        position: fixed !important; inset: 0 !important;
        z-index: 2147483647 !important;
        background: #f5f0e8 !important; color: #3e4f32 !important;
        display: flex !important; align-items: center !important;
        justify-content: center !important; padding: 20px !important;
        overflow: auto !important; text-align: center !important;
        font-family: Georgia, serif !important;
      }
      #ww-closed-overlay .ww-closed-card {
        background: #fffdf8; border: 1px solid #e1d7ca; border-radius: 16px;
        padding: 28px 22px; max-width: 380px; width: 100%;
        box-shadow: 0 10px 30px rgba(62,79,50,.12);
      }
      #ww-closed-overlay h1 {
        font-family: Georgia, serif; font-size: 1.55rem;
        line-height: 1.2; color: #3e4f32; margin: 16px 0 12px;
      }
      #ww-closed-overlay p {
        font-size: 1rem; line-height: 1.55; color: #444; white-space: pre-line;
      }
      .ww-orders-notice {
        background: #fff4e9; color: #4c3b29; border: 1px solid #dfb78f;
        border-radius: 9px; padding: 9px 11px; font-size: .78rem;
        line-height: 1.25; margin: 8px auto; max-width: 350px;
        width: calc(100% - 16px); box-sizing: border-box;
        font-family: Georgia, serif; text-align: center;
      }
      .hero > .ww-orders-notice--hero {
        position: absolute; z-index: 4;
        right: 9px; bottom: 5px;
        width: min(205px, 52%);
        max-width: none; margin: 0; padding: 6px 8px;
        font-size: .59rem; line-height: 1.17;
        border: 1px solid #cfa478; border-radius: 9px;
        background: rgba(255, 250, 242, .97);
        box-shadow: 0 1px 4px rgba(62,79,50,.08);
      }
      .ww-orders-notice--hero .ww-orders-short {
        display: block; color: #3e4f32; font-weight: bold;
        font-size: .72rem; margin-bottom: 2px;
      }
      .ww-orders-notice--hero .ww-orders-details {
        display: -webkit-box; -webkit-line-clamp: 2;
        -webkit-box-orient: vertical; overflow: hidden;
      }
      #ww-admin-preview-bar {
        position: fixed !important; z-index: 2147483646 !important;
        left: 50% !important; transform: translateX(-50%) !important;
        bottom: max(7px, env(safe-area-inset-bottom)) !important;
        width: min(calc(100% - 12px), 410px) !important;
        display: flex !important; justify-content: space-between !important;
        align-items: center !important; gap: 8px !important;
        background: #283825 !important; color: #fff !important;
        padding: 10px 9px !important; border-radius: 9px !important;
        box-shadow: 0 5px 18px #0004 !important;
        font: normal 12px/1.2 system-ui, sans-serif !important;
      }
      #ww-admin-preview-bar span { flex: 1; }
      #ww-admin-preview-bar a, #ww-admin-preview-bar button {
        border: 1px solid #e8e0d8; background: #fffdf8; color: #283825;
        font: bold 12px system-ui, sans-serif; padding: 6px 8px;
        border-radius: 7px; text-decoration: none; white-space: nowrap; cursor: pointer;
      }
      button.ww-order-disabled { opacity: .55; cursor: not-allowed !important; }
    `;
    document.head.appendChild(style);
  };

  function showClosed() {
    addStyles();
    if (document.getElementById('ww-closed-overlay')) return;
    const layer = document.createElement('div');
    layer.id = 'ww-closed-overlay';
    layer.setAttribute('role','main');
    const card = document.createElement('div');
    card.className = 'ww-closed-card';
    const eyebrow = document.createElement('div');
    eyebrow.textContent = 'WILDWOOD & WILLOW BOTANICALS';
    eyebrow.style.cssText = 'font-size:.8rem;letter-spacing:2px;font-weight:bold;';
    const heading = document.createElement('h1');
    heading.textContent = state.closed_title || defaults.closed_title;
    const message = document.createElement('p');
    message.textContent = state.closed_message || defaults.closed_message;
    const phone = document.createElement('a');
    phone.href = messengerAddress;
    phone.setAttribute('data-ww-messenger', '');
    phone.target = '_blank';
    phone.rel = 'noopener noreferrer';
    phone.textContent = 'Questions? Message Us';
    phone.style.cssText = 'display:inline-block;margin-top:12px;color:#3e4f32;font-weight:bold;';
    const admin = document.createElement('a');
    admin.href = '/admin/';
    admin.textContent = 'Admin Login';
    admin.setAttribute('aria-label', 'Open the website administration panel');
    admin.style.cssText = 'display:block;width:max-content;margin:23px auto 0;padding:9px 12px;color:#65715d;font:normal .8rem Georgia,serif;text-decoration:underline;text-underline-offset:3px;';
    card.append(eyebrow,heading,message,phone,admin);
    layer.append(card);
    document.body.append(layer);
    refreshMessengerLinks();
  }

  function pauseOrdering() {
    addStyles();
    const message = state.orders_message || defaults.orders_message;
    const hero = document.querySelector('.hero');
    let notice = document.getElementById('ww-order-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'ww-order-notice';
      notice.className = 'ww-orders-notice';
      notice.setAttribute('role','status');
    }
    if (hero) {
      // Keep the non-scrolling featured product and service panels untouched.
      // The small notice lives in the open space below the hero portrait.
      notice.classList.add('ww-orders-notice--hero');
      notice.replaceChildren();
      const heading = document.createElement('strong');
      heading.className = 'ww-orders-short';
      heading.textContent = 'Online orders paused';
      const details = document.createElement('span');
      details.className = 'ww-orders-details';
      details.textContent = 'Browse as usual. Call with any questions.';
      notice.title = message;
      notice.setAttribute('aria-label', message);
      notice.append(heading, details);
      if (notice.parentElement !== hero) hero.append(notice);
    } else {
      notice.classList.remove('ww-orders-notice--hero');
      notice.textContent = message;
      notice.removeAttribute('title');
      notice.removeAttribute('aria-label');
      const target = document.querySelector('.product-page, .cart-page, main, .shop-wrap');
      if (target && notice.parentElement !== target) target.prepend(notice);
      else if (!target && notice.parentElement !== document.body) document.body.prepend(notice);
    }
    document.querySelectorAll('.add-btn, .checkout-btn').forEach(button => {
      button.disabled = true;
      button.classList.add('ww-order-disabled');
      button.setAttribute('aria-disabled','true');
      button.title = 'Ordering temporarily paused';
    });
  }

  function applyState() {
    if (!document.body) return;
    const layer = document.getElementById('ww-closed-overlay');
    const notice = document.getElementById('ww-order-notice');
    if (state.mode === 'temporarily_closed') {
      if (notice) notice.remove();
      if (previewActive()) {
        if (layer) layer.remove();
        showPreviewBar();
        disableOrderingButtons();
      } else {
        const previewBar = document.getElementById('ww-admin-preview-bar');
        if (previewBar) previewBar.remove();
        showClosed();
      }
    } else if (state.mode === 'pause_orders') {
      if (layer) layer.remove();
      pauseOrdering();
    } else {
      if (layer) layer.remove();
      if (notice) notice.remove();
      document.querySelectorAll('.add-btn, .checkout-btn').forEach(button => {
        // Do not re-enable checkout or unpriced products just because the store is open.
        if (button.matches('.checkout-btn') || button.dataset.notReady === 'true') return;
        button.disabled = false;
        button.classList.remove('ww-order-disabled');
        button.removeAttribute('aria-disabled');
        button.removeAttribute('title');
      });
    }
    document.dispatchEvent(new CustomEvent('ww:store-status', {detail:{mode:state.mode}}));
  }

  // During migration this storefront is served by Cloudflare but edited in GitHub.
  // Read GitHub's current public file first so admin changes do not wait for a site redeploy.
  // A hosted static copy is a fallback only, not the primary source of truth.
  async function readGitHubStatus() {
    const api = 'https://api.github.com/repos/jeromeleegriffin/wildwood-willow/contents/content/settings/store-status.json?ref=main&fresh=' + Date.now();
    const response = await fetch(api, {
      cache: 'no-store',
      headers: { 'Accept': 'application/vnd.github+json' }
    });
    if (!response.ok) throw new Error('GitHub status HTTP ' + response.status);
    const data = await response.json();
    if (!data.content || data.encoding !== 'base64') throw new Error('Unexpected GitHub status format');
    const raw = atob(data.content);
    const bytes = Uint8Array.from(raw, char => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  async function readHostedStatus() {
    const response = await fetch(settingsUrl + '?fresh=' + Date.now(), { cache: 'no-store' });
    if (!response.ok) throw new Error('Hosted status HTTP ' + response.status);
    return response.json();
  }

  async function loadStatus(force = false) {
    if (promise) return promise;
    promise = (async () => {
      let data = null;
      try {
        // After ownership transfer the new Pages site can read its own static JSON.
        data = location.hostname.endsWith('github.io') ?
          await readHostedStatus() : await readGitHubStatus();
      } catch (githubError) {
        console.warn('Primary store-status lookup failed:', githubError);
        try {
          const fallback = await readHostedStatus();
          // Old static hosting may report "open" long after an admin pause.
          // Only accept a restrictive fallback. Otherwise fail closed.
          if (location.hostname.endsWith('github.io') ||
              fallback.mode === 'pause_orders' || fallback.mode === 'temporarily_closed') {
            data = fallback;
          }
        } catch (hostedError) {
          console.warn('Fallback store-status lookup failed:', hostedError);
        }
      }
      if (data && ['open', 'pause_orders', 'temporarily_closed'].includes(data.mode)) {
        state = { ...defaults, ...data };
      } else {
        // Fail closed: no current availability data must never enable ordering.
        state = { ...defaults, mode: 'pause_orders',
          orders_message: 'Online ordering is temporarily unavailable. Please try again later.' };
      }
      ready = true;
      applyState();
      return state;
    })();
    try { return await promise; }
    finally { promise = null; }
  }

  // Block direct Add to Cart calls and checkout clicks in pause mode, too.
  document.addEventListener('click', event => {
    if ((!ready || state.mode !== 'open') && event.target.closest('.add-btn, .checkout-btn')) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  window.WWStoreAvailability = {
    load: loadStatus,
    isOrderingAllowed: () => ready && state.mode === 'open',
    mode: () => state.mode,
    isPreview: previewActive,
    exitPreview: stopPreview
  };

  window.addEventListener('pageshow', event => { if (event.persisted) loadStatus(true); });
  window.addEventListener('focus', () => { if (ready) loadStatus(true); refreshMessengerLinks(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshMessengerLinks, {once:true});
  else refreshMessengerLinks();

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', loadStatus, {once:true});
  else loadStatus();
})();
