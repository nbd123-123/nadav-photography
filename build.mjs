// Builds the whole site into dist/ from content/site.json and img/.
//   npm run build
// Adding a series: one entry under a category in content/site.json (photos: file + alt).
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
// "hidden": true on a category keeps it in the file but off the site (no page, no menu link, no home section).
site.categories = site.categories.filter(c => !c.hidden);
const OUT = 'dist';
const WA = 'https://wa.me/972542233091';
const IG = 'https://www.instagram.com/nbd_visions/';
const EVENING = '#478A8E', NIGHT = '#0B2F3F'; // the light-to-dark step, and the colour every page ends on (see site.css)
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
/** Everything a section needs to sit between its neighbours: its colours, and how it melts into the next one. */
function look(c, prev, next, accent = EVENING) {
  const dark = isDark(c);
  return { cls: dark ? ` dark${prev && !isDark(prev) ? ' dusk' : ''}` : '',
    vars: `--c:${c};--next:${dark ? c : isDark(next) ? EVENING : next};--accent:${accent}` };
}
const sails = '<i class="sail"></i><i class="sail"></i><i class="sail"></i>';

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
const nav = brand => `<header class="nav"><a href="/" class="logo">${brand}</a>
<nav class="links" aria-label="ראשי">${navLinks}</nav><a class="wa" href="${WA}">וואטסאפ</a><button type="button" class="menu" aria-expanded="false">תפריט</button></header>`;
const contact = prev => `<section id="contact" class="contact${look(NIGHT, prev).cls}">
<h2><span>בואו נדבר על</span><span>האירוע הבא שלכם</span></h2>
<div class="clinks"><a href="${WA}">וואטסאפ</a><a href="tel:+972542233091" dir="ltr">054-2233091</a><a href="${IG}">אינסטגרם <span dir="ltr">@nbd_visions</span></a><a href="mailto:nadavbd1@gmail.com" dir="ltr">nadavbd1@gmail.com</a></div>
<p class="foot">© ${new Date().getFullYear()} נדב בן דוד · ירושלים</p>
</section>`;

function page({ path, title, desc, ogImg, top, body }) {
  const url = site.siteUrl + path;
  write(join(path, 'index.html'), `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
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
<body class="${isDark(top) ? 'dark' : ''}" style="--top:${top}">
${body}
<script src="/site.js" defer></script>
</body>
</html>
`);
}

// ---------- home: a walk through the series, day to night ----------
async function home() {
  const all = new Map(site.categories.flatMap(c => c.series.map(s => [s.id, { ...s, title: s.title || c.title, meta: s.meta || c.text, slug: c.slug }])));
  const list = site.home.series.map(h => ({ ...all.get(h.id), placed: h.photos }));
  let html = '';
  for (const [i, s] of list.entries()) {
    const { cls, vars } = look(s.tint, list[i - 1]?.tint, list[i + 1]?.tint || NIGHT, s.accent);
    const photos = await Promise.all(s.placed.map(async ([file, at, span, drop]) => {
      const { w, h } = await dims(file), a = w / h;
      return `<figure class="photo ${a > 1 ? 'wide' : 'tall'}" style="--at:${at};--span:${span};--drop:${drop}vh">${await img(file, `(max-width:760px) ${a > 1 ? 92 : 69}vw, ${Math.round(span * 7.7)}vw`)}</figure>`;
    }));
    html += `<section id="${s.id}" class="series${cls}" style="${vars}">${sails}
<header class="title"><h2>${esc(s.title)}</h2><p>${esc(s.meta)}</p>${s.id === 'street' ? `<a class="more" href="/${s.slug}/">לכל התמונות</a>` : ''}</header>
<div class="photos">\n${photos.join('\n')}\n</div>
</section>\n`;
  }
  const top = list[0].tint;
  const body = `${nav('NBD Visions')}
<main>
<section id="top" class="hero">
<h1>נדב בן דוד</h1>
<p>צלם אירועים, תדמית ורחוב</p>
<figure class="photo">${await img(site.home.hero, '100vw', { lazy: false })}</figure>
</section>
<section id="about" class="about"><p>אני נדב בן דוד, צלם מירושלים שעובד בכל הארץ. הגישה שלי מגיעה מצילום רחוב: להתמזג באווירה, לתפוס את הרגעים האמיתיים בלי להפריע לאנשים, ולהביא את אותה עין חדה גם למסיבות טבע, לאירועי חברה ולצילומי תדמית לעסקים.</p></section>
${html}<section class="svc dark">
<h2>מה מקבלים כשמזמינים אותי</h2>
<div class="row"><h3>תמונות ערוכות ומוכנות</h3><p>כל התמונות הנבחרות עוברות עריכת צבע אחידה, עם צבעים טבעיים וחזקים, ומוגשות בגלריה דיגיטלית שנוח לשתף ולהוריד ממנה.</p></div>
<div class="row"><h3>תיאום מלא מראש</h3><p>לפני האירוע סוגרים את לוח הזמנים, את הרגעים שחשוב לא לפספס ואת הצרכים של ההפקה או העסק, כדי שביום עצמו הכול יזרום.</p></div>
<div class="row"><h3>קישור פרטי לגלריה</h3><p>הגלריה המלאה של האירוע נשלחת בקישור פרטי משלה, שלא מופיע בחיפוש בגוגל, ואפשר להוריד ממנה תמונה בודדת או את כל התמונות יחד.</p></div>
</section>
</main>
${contact(NIGHT)}`;
  page({ path: '/', title: 'נדב בן דוד · צלם אירועים, תדמית ורחוב', desc: 'רגעים אמיתיים, צבעים טבעיים ותיעוד שמרגיש חי. צלם מירושלים שעובד בכל הארץ.',
    ogImg: await og(site.home.hero, 'home'), top, body });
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
  let html = '';
  for (const [i, s] of series.entries()) {
    const { cls, vars } = look(s.c, series[i - 1]?.c, series[i + 1]?.c || NIGHT, s.accent);
    const ps = await Promise.all(s.photos.map(async p => ({ ...p, ...(await pic(p.file)) })));
    let rowsHtml = '';
    for (const row of rows(ps)) {
      const sum = row.reduce((t, p) => t + p.a, 0);
      const figs = await Promise.all(row.map(async p =>
        `<figure class="photo" style="--a:${p.a.toFixed(3)}">${await img(p.file, `(max-width:760px) ${row.length > 1 ? 50 : 100}vw, ${Math.round(p.a / Math.max(sum, 2) * 92)}vw`)}</figure>`));
      // a short last row must not blow one photo up to full width
      rowsHtml += `<div class="jr${row.length > 2 ? ' w3' : ''}"${sum < 1.3 ? ` style="max-width:${Math.round(sum / 2 * 100)}%"` : ''}>${figs.join('')}</div>\n`;
    }
    html += `<section id="${s.id}" class="series${cls}" style="${vars}">${sails}
${s.title ? `<header class="title"><h2>${esc(s.title)}</h2>${s.meta ? `<p>${esc(s.meta)}</p>` : ''}</header>` : ''}
${rowsHtml}</section>\n`;
  }
  const titled = series.filter(s => s.title);
  const body = `${nav('נדב בן דוד<small>NBD Visions</small>')}
<main>
<section class="c-head"><a class="back" href="/">כל העבודות</a><h1>${esc(c.title)}</h1><p>${esc(c.text)}</p>
${titled.length > 1 ? `<div class="jump">${titled.map(s => `<a href="#${s.id}">${esc(s.title)}</a>`).join('')}</div>` : ''}</section>
${html}</main>
${contact(series.at(-1).c)}`;
  page({ path: `/${c.slug}/`, title: `${c.title} · נדב בן דוד`, desc: c.text, ogImg: await og(series[0].photos[0].file, c.slug), top, body });
}

// ---------- run ----------
await home();
for (const c of site.categories) await category(c);
for (const f of ['site.css', 'site.js']) copyFileSync(join('src', f), join(OUT, f));
write('_headers', `/i/*
  Cache-Control: public, max-age=604800
/*
  X-Content-Type-Options: nosniff
`);

// ---------- self-check: every local link and image in the built pages exists; share images are small enough ----------
const pages = ['/', ...site.categories.map(c => `/${c.slug}/`)];
let bad = 0;
for (const p of pages) {
  const html = readFileSync(join(OUT, p, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="(\/[^"#]*)/g)].map(m => m[1])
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
