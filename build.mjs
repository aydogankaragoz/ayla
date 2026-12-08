// Edit src/index.html, then run `npm run build`. It writes the minified,
// mangled index.html that GitHub Pages serves from the repo root.
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { minify } from 'html-minifier-terser';
import { pageChars } from './fonts.mjs';

// The fonts in fonts/ hold only the characters the page used when they were made.
const have = new Set(await readFile(new URL('./fonts/chars.txt', import.meta.url), 'utf8'));
const missing = [...await pageChars()].filter(c => !have.has(c));
if (missing.length) console.warn(`New characters not in the fonts: ${missing.join(' ')}\nRun \`npm run fonts\` to refresh them.`);

const src = await readFile(new URL('./src/index.html', import.meta.url), 'utf8');
const out = await minify(src, {
  collapseWhitespace: true,
  conservativeCollapse: false,
  removeComments: true,
  removeRedundantAttributes: true,
  removeScriptTypeAttributes: true,
  removeStyleLinkTypeAttributes: true,
  useShortDoctype: true,
  minifyCSS: { level: 1 },
  minifyJS: {
    ecma: 5,   // old TV browsers parse only ES5: no shorthand properties or arrows in the output
    compress: { passes: 2, drop_debugger: true },
    mangle: { toplevel: true },
    format: { comments: false }
  }
});
const html = '<!-- Generated from src/index.html by `npm run build`. Do not edit. -->\n' + out;
await writeFile(new URL('./index.html', import.meta.url), html);
const kb = n => (n / 1024).toFixed(1) + ' KB';
console.log(`src ${kb(src.length)} (gzip ${kb(gzipSync(src).length)}) -> index.html ${kb(html.length)} (gzip ${kb(gzipSync(html).length)})`);
