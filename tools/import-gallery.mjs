// Import a folder of exported JPEGs as a client gallery:
//   npm run import -- "<folder with JPEGs>" <slug>
// Writes galleries/<slug>/<slug>-001.jpg ... resized to a 2400px long edge (the download files).
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [src, slug] = process.argv.slice(2);
if (!src || !/^[a-z0-9-]+$/.test(slug || '')) throw new Error('usage: npm run import -- <folder> <slug (a-z, 0-9, -)>');
const files = readdirSync(src).filter(f => /\.jpe?g$/i.test(f)).sort();
if (!files.length) throw new Error('no JPEG files in ' + src);
const out = join('galleries', slug);
mkdirSync(out, { recursive: true });
let n = 0;
for (const f of files) { // one at a time: keeps memory and CPU low
  const name = `${slug}-${String(++n).padStart(3, '0')}.jpg`;
  await sharp(join(src, f)).rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true }).toFile(join(out, name));
  if (n % 20 === 0) console.log(n + '/' + files.length);
}
console.log(`done: ${n} photos in ${out}`);
