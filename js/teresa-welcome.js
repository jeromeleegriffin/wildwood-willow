(() => {
  const host = document.getElementById('teresa-welcome');
  if (!host) return;
  const play = host.querySelector('.teresa-play');
  const stop = host.querySelector('.teresa-stop');
  const video = host.querySelector('video');
  const source = '/images/teresa-welcome.mp4';
  let active = false;
  function restore(focus = false) {
    active = false;
    video.pause();
    if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
    video.hidden = true;
    stop.hidden = true;
    host.classList.remove('is-playing');
    play.hidden = false;
    if (focus) play.focus({preventScroll:true});
  }
  play.addEventListener('click', async () => {
    if (active) return;
    active = true;
    video.src = source;
    video.hidden = false;
    stop.hidden = false;
    play.hidden = true;
    host.classList.add('is-playing');
    try { await video.play(); } catch (_) { if (active) restore(true); }
  });
  stop.addEventListener('click', () => restore(true));
  video.addEventListener('ended', () => restore());
  video.addEventListener('error', () => { if (active) restore(true); });
  document.addEventListener('keydown', e => { if (active && e.key === 'Escape') restore(true); });
  // The original portrait is always available if the video has not been uploaded.
  fetch(source, {method:'HEAD', cache:'no-store'}).then(r => {
    if (r.ok && (r.headers.get('content-type') || '').includes('video/')) play.hidden = false;
  }).catch(() => {});
})();