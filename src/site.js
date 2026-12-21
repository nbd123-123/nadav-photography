// Menu, lightbox and (on client galleries) ZIP downloads. No dependencies except JSZip on gallery pages.
(() => {
  const nav = document.querySelector('.nav');
  const menu = document.querySelector('.menu');
  if (menu) menu.onclick = () => menu.setAttribute('aria-expanded', nav.classList.toggle('open'));

  // ---- lightbox: every <a class="lb"> on the page, in document order ----
  const items = [...document.querySelectorAll('a.lb')];
  if (!items.length) return;
  const box = document.createElement('div');
  box.className = 'lbx';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'תמונה מוגדלת');
  box.innerHTML = '<div><span></span><button type="button" data-a="close">סגירה</button></div><img alt="">' +
    '<div><button type="button" data-a="prev">הקודמת</button><a download hidden>הורדה</a><button type="button" data-a="next">הבאה</button></div>';
  document.body.append(box);
  const img = box.querySelector('img'), count = box.querySelector('span'), dl = box.querySelector('a');
  let i = 0, opener = null;

  const show = () => {
    const a = items[i];
    img.src = a.href;
    img.alt = a.querySelector('img')?.alt || '';
    count.textContent = `${i + 1} מתוך ${items.length}`;
    dl.hidden = !a.dataset.dl;
    if (a.dataset.dl) dl.href = a.dataset.dl;
    const next = items[(i + 1) % items.length];
    new Image().src = next.href; // preload the next one
  };
  const step = d => { i = (i + d + items.length) % items.length; show(); };
  const close = () => { box.hidden = true; document.body.classList.remove('lock'); img.removeAttribute('src'); opener?.focus(); };

  items.forEach((a, n) => a.addEventListener('click', e => {
    e.preventDefault();
    i = n; opener = a;
    box.hidden = false;
    document.body.classList.add('lock');
    show();
    box.querySelector('[data-a=close]').focus();
  }));
  box.addEventListener('click', e => {
    const a = e.target.dataset.a;
    if (a === 'close' || e.target === box) close();
    else if (a === 'prev') step(-1);
    else if (a === 'next') step(1);
  });
  document.addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') step(1); // RTL: left is forward
    else if (e.key === 'ArrowRight') step(-1);
  });
  let x0 = 0, y0 = 0;
  img.addEventListener('touchstart', e => { x0 = e.changedTouches[0].clientX; y0 = e.changedTouches[0].clientY; }, { passive: true });
  img.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  // ---- client gallery: download everything as ZIP parts (small parts work on phones) ----
  const zips = document.querySelector('.zips');
  if (!zips) return;
  document.querySelector('.zip').onclick = () => { zips.hidden = !zips.hidden; };
  const files = items.map(a => a.dataset.dl), size = 50, parts = Math.ceil(files.length / size);
  const slug = zips.dataset.slug;
  for (let p = 0; p < parts; p++) {
    const from = p * size, to = Math.min(from + size, files.length);
    const b = document.createElement('button');
    b.type = 'button';
    const label = b.textContent = `חלק ${p + 1} · תמונות ${from + 1}-${to}`;
    b.onclick = async () => {
      const all = zips.querySelectorAll('button');
      all.forEach(x => { x.disabled = true; });
      try {
        const zip = new JSZip();
        for (let k = from; k < to; k++) {
          b.textContent = `מכין ${k - from + 1} / ${to - from}…`;
          const r = await fetch(files[k]);
          if (!r.ok) throw new Error(r.status);
          zip.file(files[k].split('/').pop(), await r.blob(), { binary: true });
        }
        b.textContent = 'יוצר ZIP…';
        const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob', compression: 'STORE' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = parts > 1 ? `${slug}-part${p + 1}.zip` : `${slug}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        b.textContent = 'ההורדה התחילה';
      } catch {
        b.textContent = 'נכשל, נסו שוב';
      }
      setTimeout(() => { all.forEach(x => { x.disabled = false; }); b.textContent = label; }, 2500);
    };
    zips.querySelector('div').append(b);
  }
})();
