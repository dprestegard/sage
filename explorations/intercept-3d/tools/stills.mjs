// Stills of every style, headless.
//   node tools/stills.mjs [subject] [outdir]
// Writes one sheet per style (four moments) and one sheet comparing the styles.

import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { STYLES, createStage, createTarget, drawText, rect } from '../src/styles.js';
import { writePng, image, paste } from './png.mjs';

const subject = process.argv[2] || 'bomber';
const dir = process.argv[3] || join(fileURLToPath(new URL('..', import.meta.url)), 'stills');
const MOMENTS = [1.2, 4.35, 5.9, 8.6];
const stage = createStage();
const ink = [255, 255, 255];

const label = (img, text, x, y) => {
  const t = createTarget(text.length * 12 + 12, 22);
  drawText(t, text, 6, 4, 1, 2);
  paste(img, t, new Uint8Array([0, 0, 0, ...ink]), x, y);
};

for (const style of STYLES) {
  const img = image(1284, 804, [40, 40, 40]);
  const times = [];
  MOMENTS.forEach((m, i) => {
    stage.jump(style, subject, m);
    paste(img, stage.out, style.palette, (i % 2) * 644, ((i / 2) | 0) * 404);
    const t0 = performance.now();
    stage.draw(style, subject, m);
    times.push(Math.round(performance.now() - t0));
  });
  writePng(join(dir, `${subject}-${style.id}.png`), img.w, img.h, img.rgb);
  console.log(style.id, 'ms per frame:', times.join(' '));
}

const sheet = image(1284, 804, [40, 40, 40]);
STYLES.forEach((style, i) => {
  stage.jump(style, subject, 5.4);
  const x = (i % 2) * 644, y = ((i / 2) | 0) * 404;
  paste(sheet, stage.out, style.palette, x, y);
  label(sheet, `${'ABCD'[i]}  ${style.name}`, x, y + (style.id === 'dossier' ? 342 : 310));
});
writePng(join(dir, `${subject}-compare.png`), sheet.w, sheet.h, sheet.rgb);
console.log('wrote', dir);
