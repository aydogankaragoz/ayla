// Downloads Fraunces and Nunito from Google Fonts, cut down to the characters
// src/index.html uses, into fonts/. Run `npm run fonts` after adding text with
// new characters (the build warns when that happens).
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const FAMILIES = [
  ['fraunces', 'Fraunces:opsz,wght,SOFT@9..144,700,0..100'],      // weight pinned to 700: halves the file, opsz and SOFT stay live
  ['nunito', 'Nunito:wght@500..800']
];

// Every letter, digit and punctuation mark in the page, in both cases (CSS uppercases
// labels, so Turkish ı/i need their İ/I forms), plus printable ASCII. Emoji are left
// to the emoji font.
export async function pageChars() {
  const src = await readFile(new URL('./src/index.html', import.meta.url), 'utf8');
  const set = new Set();
  for (let c = 0x20; c < 0x7f; c++) set.add(String.fromCodePoint(c));
  for (const ch of src) {
    const cp = ch.codePointAt(0);
    if (cp < 0x20 || (cp >= 0x2190 && cp !== 0x2212)) continue;      // emoji, arrows, symbols: not from these fonts
    for (const v of [ch, ch.toLocaleUpperCase('tr'), ch.toLocaleLowerCase('tr'), ch.toUpperCase(), ch.toLowerCase()])
      if ([...v].length === 1) set.add(v);
  }
  return [...set].sort().join('');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const text = await pageChars();
  await mkdir(new URL('./fonts/', import.meta.url), { recursive: true });
  await writeFile(new URL('./fonts/chars.txt', import.meta.url), text);
  for (const [name, fam] of FAMILIES) {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${fam}&text=${encodeURIComponent(text)}&display=swap`, { headers: { 'User-Agent': UA } })).text();
    const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]);
    if (urls.length !== 1) throw new Error(`${name}: expected one font file, got ${urls.length}\n${css}`);
    const buf = Buffer.from(await (await fetch(urls[0], { headers: { 'User-Agent': UA } })).arrayBuffer());
    await writeFile(new URL(`./fonts/${name}.woff2`, import.meta.url), buf);
    console.log(`${name}.woff2 ${(buf.length / 1024).toFixed(1)} KB, ${[...text].length} characters`);
  }
}
