// Nixie tubes: an orange glowing numeral in front of the unlit numerals stacked behind
// it, under a honeycomb mesh. Drawn at full resolution with glow (like the scope) into
// wells the VGA layer leaves dark. Each tube is TW x TH logical pixels.

export const TW = 12;
export const TH = 20;

// Numerals as wire paths in a 10 x 16 box (0,0 top-left).
const DIGITS = {
  0: (c) => { c.ellipse(5, 8, 4, 7, 0, 0, Math.PI * 2); },
  1: (c) => { c.moveTo(5, 1); c.lineTo(5, 15); c.moveTo(5, 1); c.lineTo(2.5, 3.5); },
  2: (c) => { c.moveTo(1.2, 4.5); c.bezierCurveTo(1.5, 0, 8.8, 0, 8.6, 4.5); c.bezierCurveTo(8.4, 8, 3, 10, 1.2, 15); c.lineTo(9, 15); },
  3: (c) => { c.moveTo(1.2, 1); c.lineTo(8.6, 1); c.lineTo(4.6, 6.6); c.bezierCurveTo(9.8, 6.4, 9.8, 15.6, 5, 15.2); c.bezierCurveTo(3, 15.1, 1.6, 14, 1.2, 12.6); },
  4: (c) => { c.moveTo(7, 15); c.lineTo(7, 1); c.lineTo(1, 11); c.lineTo(9.2, 11); },
  5: (c) => { c.moveTo(8.6, 1); c.lineTo(2, 1); c.lineTo(1.6, 7); c.bezierCurveTo(6, 4.8, 9.6, 7.6, 8.8, 11); c.bezierCurveTo(8, 15.8, 2.6, 16, 1.2, 13); },
  6: (c) => { c.moveTo(7.8, 1.5); c.bezierCurveTo(3, 3.5, 1, 8, 1.2, 11); c.ellipse(5, 11, 3.8, 4, 0, Math.PI, Math.PI * 3); },
  7: (c) => { c.moveTo(1, 1); c.lineTo(9, 1); c.lineTo(3.4, 15); },
  8: (c) => { c.ellipse(5, 4.4, 3.2, 3.4, 0, 0, Math.PI * 2); c.moveTo(9, 11.4); c.ellipse(5, 11.4, 4, 4, 0, 0, Math.PI * 2); },
  9: (c) => { c.ellipse(5, 5, 3.8, 4, 0, 0, Math.PI * 2); c.moveTo(8.8, 5); c.bezierCurveTo(9, 9, 7, 13, 2.2, 14.5); },
};

const ORDER = ['1', '0', '9', '8', '7', '6', '5', '4', '3', '2'];

let mesh = null;
let meshScale = 0;

function makeMesh(s) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(TW * s);
  c.height = Math.ceil(TH * s);
  const x = c.getContext('2d');
  x.scale(s, s);
  x.strokeStyle = 'rgba(120,110,95,0.22)';
  x.lineWidth = 0.35;
  const hr = 1.4;
  const hw = hr * Math.sqrt(3);
  for (let row = -1; row < TH / (hr * 1.5) + 1; row++) {
    for (let col = -1; col < TW / hw + 1; col++) {
      const px = col * hw + (row % 2 ? hw / 2 : 0);
      const py = row * hr * 1.5;
      x.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        const qx = px + Math.cos(a) * hr;
        const qy = py + Math.sin(a) * hr;
        if (k) x.lineTo(qx, qy);
        else x.moveTo(qx, qy);
      }
      x.closePath();
      x.stroke();
    }
  }
  return c;
}

function numeral(ctx, ch, x, y) {
  ctx.save();
  ctx.translate(x + 1, y + 2);
  ctx.beginPath();
  DIGITS[ch](ctx);
  ctx.stroke();
  ctx.restore();
}

// One tube. `ch` is a digit, ' ' for a dark tube, or '-'.
export function nixie(ctx, s, x, y, ch, flicker = 1) {
  if (meshScale !== s) {
    mesh = makeMesh(s);
    meshScale = s;
  }
  ctx.save();
  // glass and cathode stack
  const gr = ctx.createLinearGradient(x, y, x, y + TH);
  gr.addColorStop(0, '#1a1410');
  gr.addColorStop(1, '#0a0806');
  ctx.fillStyle = gr;
  ctx.fillRect(x, y, TW, TH);
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = 'rgba(150,120,90,0.13)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of ORDER) if (d !== ch) numeral(ctx, d, x, y);
  if (ch !== ' ' && DIGITS[ch]) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,96,20,${0.55 * flicker})`;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = 'rgba(255,90,10,0.9)';
    ctx.shadowBlur = 5 * s;
    numeral(ctx, ch, x, y);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255,200,140,${0.95 * flicker})`;
    ctx.lineWidth = 0.9;
    numeral(ctx, ch, x, y);
  } else if (ch === '-') {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,150,70,${0.9 * flicker})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 3, y + TH / 2);
    ctx.lineTo(x + TW - 3, y + TH / 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(mesh, x, y, TW, TH);
  // glass highlight
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fillRect(x + 1, y + 1, 2, TH - 2);
  ctx.restore();
}

// Glowing separator dots (a colon or decimal point neon lamp).
export function neonDot(ctx, s, x, y, on = true) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = on ? 'rgba(255,170,90,0.95)' : 'rgba(150,120,90,0.15)';
  if (on) {
    ctx.shadowColor = 'rgba(255,90,10,0.9)';
    ctx.shadowBlur = 4 * s;
  }
  ctx.beginPath();
  ctx.arc(x, y, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// A row of tubes showing `text` (digits, spaces, '-', ':' and '.').
// Colons and points take a narrow 4-px slot. Returns the width used.
export function nixieRow(ctx, s, x, y, text, flicker = 1) {
  let cx = x;
  for (const ch of text) {
    if (ch === ':') {
      neonDot(ctx, s, cx + 2, y + TH * 0.35);
      neonDot(ctx, s, cx + 2, y + TH * 0.68);
      cx += 4;
    } else if (ch === '.') {
      neonDot(ctx, s, cx + 2, y + TH - 2.5);
      cx += 4;
    } else {
      nixie(ctx, s, cx, y, ch, flicker);
      cx += TW + 1;
    }
  }
  return cx - x;
}

export const rowWidth = (text) => [...text].reduce((w, ch) => w + (ch === ':' || ch === '.' ? 4 : TW + 1), 0);
