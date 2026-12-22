// Builds the whole site into dist/ from content/site.json, img/ and galleries/.
//   npm run build
// Adding a series: one entry under a category in content/site.json (photos: file + alt).
// Adding a client gallery: npm run import -- <folder> <slug>, then one entry under "galleries".
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
// "hidden": true on a category keeps its photos in the file but off the site (no page, no menu link, no home section).
site.categories = site.categories.filter(c => !c.hidden);
const OUT = 'dist';
const WA = 'https://wa.me/972542233091';
const IG = 'https://www.instagram.com/nbd_visions/';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const ensure = f => mkdirSync(dirname(f), { recursive: true });
const fresh = (out, src) => existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;
const write = (f, s) => { ensure(join(OUT, f)); writeFileSync(join(OUT, f), s); };

// ---------- images ----------
const meta = new Map();
async function dims(src) {
  if (!meta.has(src)) {
    const m = await sharp(src).metadata();
    const turned = (m.orientation || 1) > 4;
    meta.set(src, { w: turned ? m.height : m.width, h: turned ? m.width : m.height });
  }
  return meta.get(src);
}

/** WebP variants of one source photo. Never enlarges, never crops. */
async function pic(src, widths = [480, 960, 1600, 2400]) {
  const { w, h } = await dims(src);
  const ws = widths.filter(x => x < w);
  if (ws.length < widths.length) ws.push(Math.min(w, widths.at(-1)));
  const base = '/i/' + src.replace(/\.\w+$/, '').replace(/[^\w/-]/g, '_');
  for (const x of ws) {
    const out = join(OUT, `${base}-${x}.webp`);
    if (fresh(out, src)) continue;
    ensure(out);
    await sharp(src).rotate().resize({ width: x }).webp({ quality: 78 }).toFile(out);
  }
  return { w, h, a: w / h, src: `${base}-${ws[Math.min(1, ws.length - 1)]}.webp`, big: `${base}-${ws.at(-1)}.webp`,
    srcset: ws.map(x => `${base}-${x}.webp ${x}w`).join(', ') };
}

const alts = new Map(site.categories.flatMap(c => c.series.flatMap(s => s.photos.map(p => [p.file, p.alt]))));

async function img(src, sizes, { lazy = true, link = true, alt = alts.get(src) || '' } = {}) {
  const p = await pic(src);
  const tag = `<img src="${p.src}" srcset="${p.srcset}" sizes="${sizes}" alt="${esc(alt)}" width="${p.w}" height="${p.h}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;
  return link ? `<a class="lb" href="${p.big}">${tag}</a>` : tag;
}

/** Matte background tint from a photo: its average colour, pushed to a very dark or a light matte tone. */
async function tint(src) {
  const { channels: [r, g, b] } = await sharp(src).resize(64).stats();
  const [R, G, B] = [r.mean / 255, g.mean / 255, b.mean / 255];
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const hue = !d ? 0 : max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  const L = l < 0.42 ? 0.11 : 0.86, S = Math.min(s, l < 0.42 ? 0.3 : 0.45);
  const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs(hue % 2 - 1)), m = L - c / 2;
  const rgb = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(hue) % 6];
  return '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
const isDark = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) < 128; };
const fg = hex => isDark(hex) ? '#EFE7DC' : '#1B1714';

/** 1200x630 share image under 300 KB (a crop is fine here: it is not shown on the site). */
async function og(src, name) {
  const out = join(OUT, 'og', name + '.jpg');
  ensure(out);
  for (let q = 82; q >= 40; q -= 8) {
    await sharp(src).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: q, mozjpeg: true }).toFile(out);
    if (statSync(out).size < 300 * 1024) break;
  }
  return `${site.siteUrl}/og/${name}.jpg`;
}

// ---------- shared markup ----------
const navLinks = site.categories.map(c => `<a href="/${c.slug}/">${esc(c.nav || c.title)}</a>`).join('') + '<a href="/#about">עליי</a>';
const nav = `<header class="nav"><a href="/" class="logo">נדב בן דוד<small>NBD Visions</small></a>
<nav class="links" aria-label="ראשי">${navLinks}</nav><a class="wa" href="${WA}">וואטסאפ</a><button type="button" class="menu" aria-expanded="false">תפריט</button></header>`;
const contact = from => `<section id="contact" class="contact" style="--from:${from}">
<h2><span>בואו נדבר על</span><span>האירוע הבא שלכם</span></h2>
<div class="clinks"><a href="${WA}">וואטסאפ</a><a href="tel:+972542233091" dir="ltr">054-2233091</a><a href="${IG}">אינסטגרם <span dir="ltr">@nbd_visions</span></a><a href="mailto:nadavbd1@gmail.com" dir="ltr">nadavbd1@gmail.com</a></div>
<p class="foot">© ${new Date().getFullYear()} נדב בן דוד · ירושלים</p>
</section>`;

function page({ path, title, desc, ogImg, top, body, cls = '', noindex = false, scripts = '' }) {
  const url = site.siteUrl + path;
  write(join(path, 'index.html'), `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow,noarchive">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:locale" content="he_IL">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ogImg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${top}">
<link rel="icon" href="data:,">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500&amp;family=Heebo:wght@300;400;500&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">
</head>
<body style="--top:${top}">
<div class="r" style="--top:${top};--topfg:${fg(top)}">
<div class="p ${cls}">
${body}
</div>
</div>
${scripts}<script src="/site.js" defer></script>
</body>
</html>
`);
}

// ---------- home (the approved mockup, section by section) ----------
async function home() {
  const h = site.home, cat = Object.fromEntries(site.categories.map(c => [c.slug, c]));
  const fig = async (cls, src, sizes) => `<figure class="${cls}">${await img(src, sizes)}</figure>`;
  const M = '(max-width:760px) 100vw, ';
  const body = `${nav}
<main>
<section id="top" class="hero">
<figure>${await img(h.hero, '100vw', { lazy: false, link: false })}</figure>
<div class="h-txt"><h1><span class="nm">נדב בן דוד</span><span>צלם אירועים,</span><span>תדמית ורחוב</span></h1>
<div class="h-side"><p>רגעים אמיתיים, צבעים טבעיים ותיעוד שמרגיש חי.</p><div class="cta"><a href="#events">לעבודות</a><a href="${WA}">לדבר בוואטסאפ</a></div></div></div>
</section>
<section id="about" class="about"><p>אני נדב בן דוד, צלם מירושלים שעובד בכל הארץ. הגישה שלי מגיעה מצילום רחוב: להתמזג באווירה, לתפוס את הרגעים האמיתיים בלי להפריע לאנשים, ולהביא את אותה עין חדה גם למסיבות טבע, לאירועי חברה ולצילומי תדמית לעסקים.</p></section>
<section id="events" class="ch day">
<div class="hd"><h2>${esc(cat.events.title)}</h2><p>${esc(h.eventsText)}</p><a class="more" href="/events/">לכל התמונות</a></div>
${await fig('lead', h.day[0], M + '38vw')}
${await fig('s1', h.day[1], '(max-width:760px) 62vw, 38vw')}
</section>
<section class="ch night">
${await fig('lead', h.night[0], M + '60vw')}
<div class="hd"><h2>וכשיורד הלילה</h2><p>קלופ x עידו רחמים, הופעה חיה.</p></div>
${await fig('s1', h.night[1], '(max-width:760px) 62vw, 22vw')}
</section>
<section id="street" class="ch street">
<div class="hd"><h2>${esc(cat.street.title)}</h2><p>${esc(cat.street.text)}</p><a class="more" href="/street/">לכל התמונות</a></div>
${await fig('lead', h.street[0], M + '46vw')}
${await fig('s1', h.street[1], '(max-width:760px) 62vw, 22vw')}
${await fig('s2', h.street[2], '(max-width:760px) 53vw, 22vw')}
</section>
<section id="biz" class="ch biz">
${await fig('lead', h.biz[0], M + '54vw')}
<div class="hd"><h2>${esc(cat.business.title)}</h2><p>${esc(h.bizText)}</p><a class="more" href="/business/">לכל התמונות</a></div>
${await fig('s1', h.biz[1], '(max-width:760px) 62vw, 22vw')}
</section>
${cat.family ? `<section id="family" class="ch fam">
<div class="hd"><h2>${esc(cat.family.title)}</h2><p>${esc(cat.family.text)}</p><a class="more" href="/family/">לכל התמונות</a></div>
${await fig('lead', h.fam[0], M + '54vw')}
</section>` : ''}
<section class="svc${cat.family ? '' : ' nofam'}">
<h2>מה מקבלים כשמזמינים אותי</h2>
<div class="row"><h3>תמונות ערוכות ומוכנות</h3><p>כל התמונות הנבחרות עוברות עריכת צבע אחידה, עם צבעים טבעיים וחזקים, ומוגשות בגלריה דיגיטלית שנוח לשתף ולהוריד ממנה.</p></div>
<div class="row"><h3>תיאום מלא מראש</h3><p>לפני האירוע סוגרים את לוח הזמנים, את הרגעים שחשוב לא לפספס ואת הצרכים של ההפקה או העסק, כדי שביום עצמו הכול יזרום.</p></div>
<div class="row"><h3>קישור פרטי לגלריה</h3><p>הגלריה של האירוע נשלחת בקישור פרטי שלא מופיע בחיפוש בגוגל, ואפשר להוריד ממנה תמונה בודדת או את כל התמונות יחד.</p></div>
</section>
</main>
${contact('var(--paper)')}`;
  page({ path: '/', title: 'נדב בן דוד · צלם אירועים, תדמית ורחוב', desc: 'רגעים אמיתיים, צבעים טבעיים ותיעוד שמרגיש חי. צלם מירושלים שעובד בכל הארץ.',
    ogImg: await og(h.hero, 'home'), top: '#EADFCB', body });
}

// ---------- category pages ----------
/** Justified rows: photos keep their real ratio; a row closes once it is about two "landscapes" wide. */
function rows(photos) {
  const out = [];
  let row = [];
  for (const p of photos) {
    row.push(p);
    if (row.reduce((s, x) => s + x.a, 0) >= 1.95) { out.push(row); row = []; }
  }
  if (row.length) out.push(row);
  return out;
}

async function category(c) {
  const series = c.series.filter(s => s.photos.length);
  for (const s of series) s.c = s.tint || await tint(s.photos[0].file);
  const top = series[0].c;
  let prev = top, html = '';
  for (const s of series) {
    const ps = await Promise.all(s.photos.map(async p => ({ ...p, ...(await pic(p.file)) })));
    let rowsHtml = '';
    for (const row of rows(ps)) {
      const sum = row.reduce((t, p) => t + p.a, 0);
      const figs = await Promise.all(row.map(async p =>
        `<figure style="--a:${p.a.toFixed(3)}">${await img(p.file, `(max-width:760px) ${row.length > 1 ? 50 : 100}vw, ${Math.round(p.a / Math.max(sum, 2) * 92)}vw`)}</figure>`));
      // a short last row must not blow one photo up to full width
      rowsHtml += `<div class="jr${row.length > 2 ? ' w3' : ''}"${sum < 1.3 ? ` style="max-width:${Math.round(sum / 2 * 100)}%"` : ''}>${figs.join('')}</div>\n`;
    }
    html += `<section id="${s.id}" class="ser" style="--prev:${prev};--c:${s.c};--fg:${fg(s.c)}${s === series[0] ? ';padding-top:3cqw' : ''}">
${s.title ? `<h2>${esc(s.title)}</h2>${s.meta ? `<p class="meta">${esc(s.meta)}</p>` : ''}` : ''}
${rowsHtml}</section>\n`;
    prev = s.c;
  }
  const titled = series.filter(s => s.title);
  const body = `${nav}
<main>
<section class="c-head"><a class="back" href="/">כל העבודות</a><h1>${esc(c.title)}</h1><p>${esc(c.text)}</p>
${titled.length > 1 ? `<div class="jump">${titled.map(s => `<a href="#${s.id}">${esc(s.title)}</a>`).join('')}</div>` : ''}</section>
${html}</main>
${contact(prev)}`;
  page({ path: `/${c.slug}/`, title: `${c.title} · נדב בן דוד`, desc: c.text, ogImg: await og(series[0].photos[0].file, c.slug), top, body });
}

// ---------- client galleries (unlisted, noindex) ----------
async function gallery(g) {
  const dir = join('galleries', g.slug);
  const files = readdirSync(dir).filter(f => /\.jpe?g$/i.test(f)).sort();
  const lead = join(dir, g.lead || files[0]);
  const top = g.tint || await tint(lead);
  let figs = '';
  for (const [n, f] of files.entries()) {
    const src = join(dir, f), p = await pic(src, [640, 1600]);
    const full = `/g/${g.slug}/full/${f}`;
    if (!fresh(join(OUT, full), src)) { ensure(join(OUT, full)); copyFileSync(src, join(OUT, full)); }
    figs += `<figure><a class="lb" href="${p.big}" data-dl="${full}"><img src="${p.src.replace(/-\d+\.webp$/, '-640.webp')}" alt="תמונה ${n + 1}" width="${p.w}" height="${p.h}" loading="lazy" decoding="async"></a><figcaption><span>${n + 1}</span><a href="${full}" download>הורדה</a></figcaption></figure>\n`;
  }
  const body = `<header class="nav"><a href="/" class="logo">נדב בן דוד<small>NBD Visions</small></a><a class="wa" href="/">לאתר של נדב</a></header>
<main>
<section class="g-head"><h1>${esc(g.title)}</h1><p class="meta">${files.length} תמונות${g.date ? ` · <span dir="ltr">${esc(g.date)}</span>` : ''}</p></section>
${g.note ? `<p class="g-note">${esc(g.note)}</p>` : ''}
<div class="g-bar"><span>תמונות ערוכות</span><button type="button" class="zip">הורדת כל התמונות</button></div>
<div class="zips" data-slug="${g.slug}" hidden><p>הכול מחולק לכמה קובצי ZIP קטנים כדי שההורדה תעבוד טוב גם בטלפון. בחרו חלק:</p><div></div></div>
<div class="g-grid">
${figs}</div>
</main>
<footer class="g-foot"><p class="by">צולם ע״י נדב בן דוד</p><h2>אהבתם את התמונות? בואו נדבר על האירוע הבא שלכם</h2>
<div class="clinks"><a href="${WA}">וואטסאפ</a><a href="${IG}">אינסטגרם <span dir="ltr">@nbd_visions</span></a><a href="/">תיק העבודות</a></div>
<p class="foot">מי שרוצה שתמונה שלו תוסר, לפנות ל-<span dir="ltr">054-2233091</span></p></footer>`;
  page({ path: `/g/${g.slug}/`, title: `${g.title} · נדב בן דוד`, desc: `${files.length} תמונות מהאירוע, לצפייה ולהורדה.`,
    ogImg: await og(lead, 'g-' + g.slug), top, body, cls: 'g', noindex: true, scripts: '<script src="/jszip.min.js" defer></script>\n' });
  return files.length;
}

// ---------- run ----------
await home();
for (const c of site.categories) await category(c);
for (const g of site.galleries) console.log(`gallery ${g.slug}: ${await gallery(g)} photos`);
for (const f of ['site.css', 'site.js', 'jszip.min.js']) copyFileSync(join('src', f), join(OUT, f));
write('_redirects', site.galleries.filter(g => g.short).map(g => `/${g.short} /g/${g.slug}/ 302`).join('\n') + '\n');
write('_headers', `/g/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Referrer-Policy: no-referrer
/i/*
  Cache-Control: public, max-age=604800
/*
  X-Content-Type-Options: nosniff
`);

// ---------- self-check: every local link and image in the built pages exists; share images are small enough ----------
const pages = ['/', ...site.categories.map(c => `/${c.slug}/`), ...site.galleries.map(g => `/g/${g.slug}/`)];
let bad = 0;
for (const p of pages) {
  const html = readFileSync(join(OUT, p, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href|data-dl)="(\/[^"#]*)/g)].map(m => m[1])
    .concat([...html.matchAll(/srcset="([^"]+)"/g)].flatMap(m => m[1].split(', ').map(s => s.split(' ')[0])));
  for (const r of new Set(refs)) {
    const f = join(OUT, r.endsWith('/') ? r + 'index.html' : r);
    if (!existsSync(f)) { console.error(`BROKEN in ${p}: ${r}`); bad++; }
  }
  if (!/og:image" content="https?:\/\//.test(html)) { console.error(`no absolute og:image in ${p}`); bad++; }
}
for (const f of readdirSync(join(OUT, 'og'))) if (statSync(join(OUT, 'og', f)).size >= 300 * 1024) { console.error('og too big: ' + f); bad++; }
if (bad) { console.error(`${bad} problems`); process.exit(1); }
console.log(`built ${pages.length} pages, all links and images check out`);
