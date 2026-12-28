// Low-poly mesh builders, and drawing a mesh: lit solid, depth only, or edges.

import {
  R, tri, line3, add, sub, mul, dot, cross, norm, apply, toView, project,
} from './raster.js';

const TAU = Math.PI * 2;

export const mesh = () => ({ v: [], f: [] });
const vert = (m, p) => m.v.push(p) - 1;
const face = (m, v, ramp, extra = {}) => m.f.push({ v, ramp, tone: 1, ...extra });

// A surface of revolution. profile is [[along, radius, ramp?], ...].
export function lathe(profile, seg, ramp, { at = [0, 0, 0], axis = 'x', squash = 1, stripes, jitter = 0 } = {}) {
  const m = mesh();
  const point = (s, r, a, n) => {
    const j = jitter ? 1 + Math.sin(n * 12.9898) * jitter : 1;
    const c = Math.cos(a) * r * j, d = Math.sin(a) * r * j;
    return axis === 'x' ? [at[0] + s, at[1] + c * squash, at[2] + d] : [at[0] + c, at[1] + s, at[2] + d * squash];
  };
  const rings = profile.map(([s, r], i) => (r <= 0
    ? Array(seg).fill(vert(m, point(s, 0, 0, 0)))
    : Array.from({ length: seg }, (_, k) => vert(m, point(s, r, (k / seg) * TAU, i * 31 + k)))));
  const mean = Math.max(...profile.map((p) => p[1]));
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      const ids = [rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]];
      const uniq = ids.filter((v, j) => ids.indexOf(v) === j);
      if (uniq.length < 3) continue;
      const uvFor = (row, col) => [profile[row][0], (col / seg) * TAU * mean];
      const uvAll = [uvFor(i, k), uvFor(i, k + 1), uvFor(i + 1, k + 1), uvFor(i + 1, k)];
      let c = profile[i][2] === undefined ? ramp : profile[i][2];
      if (stripes && k % 2) c = stripes;
      face(m, uniq, c, { smooth: true, axis, axisAt: at, uv: uniq.map((v) => uvAll[ids.indexOf(v)]) });
    }
  }
  return m;
}

// A flat shape with a little thickness. plane 'xz' is a wing, 'xy' is a fin.
export function slab(pts, thick, ramp, { plane = 'xz', at = 0 } = {}) {
  const m = mesh();
  const p3 = ([a, b], o) => (plane === 'xz' ? [a, at + o, b] : [a, b, at + o]);
  const top = pts.map((p) => vert(m, p3(p, thick / 2)));
  const bot = pts.map((p) => vert(m, p3(p, -thick / 2)));
  face(m, top, ramp, { uv: pts });
  face(m, bot, ramp, { uv: pts });
  for (let i = 0; i < pts.length; i++) {
    const n = (i + 1) % pts.length;
    face(m, [top[i], top[n], bot[n], bot[i]], ramp, { uv: [pts[i], pts[n], pts[n], pts[i]], tone: 0.8 });
  }
  return m;
}

export function box([cx, cy, cz], [sx, sy, sz], ramp, extra = {}) {
  const m = mesh();
  const p = [];
  for (let i = 0; i < 8; i++) p.push(vert(m, [cx + (i & 1 ? sx : -sx) / 2, cy + (i & 2 ? sy : -sy) / 2, cz + (i & 4 ? sz : -sz) / 2]));
  const quad = (a, b, c, d) => face(m, [p[a], p[b], p[c], p[d]], ramp, { uv: [a, b, c, d].map((i) => [m.v[p[i]][0] + m.v[p[i]][2], m.v[p[i]][1]]), ...extra });
  quad(0, 1, 3, 2); quad(4, 5, 7, 6); quad(0, 1, 5, 4); quad(2, 3, 7, 6); quad(0, 2, 6, 4); quad(1, 3, 7, 5);
  return m;
}

// A painted marking: a star or a disc lying flat just off a surface.
export function decal([x, y, z], r, ramp, { plane = 'xz', points = 5, inner = 0.42 } = {}) {
  const m = mesh();
  const n = points * 2;
  const c = vert(m, [x, y, z]);
  const rim = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = i & 1 ? r * inner : r;
    const u = Math.cos(a) * k, v = Math.sin(a) * k;
    rim.push(vert(m, plane === 'xz' ? [x + u, y, z + v] : [x + v, y + u, z]));
  }
  for (let i = 0; i < n; i++) face(m, [c, rim[i], rim[(i + 1) % n]], ramp, { decal: true, lift: true });
  return m;
}

export function merge(...list) {
  const m = mesh();
  for (const part of list) {
    const base = m.v.length;
    m.v.push(...part.v);
    for (const f of part.f) m.f.push({ ...f, v: f.v.map((i) => i + base) });
  }
  return m;
}

export const mirrorZ = (m) => ({
  v: m.v.map(([x, y, z]) => [x, y, -z]),
  f: m.f.map((f) => ({ ...f })),
});

// Normals, centroid, and which edges a line drawing should show.
export function finalize(m) {
  const vn = m.v.map(() => [0, 0, 0]);
  const c = [0, 0, 0];
  for (const p of m.v) for (let k = 0; k < 3; k++) c[k] += p[k] / m.v.length;
  m.c = c;
  const edges = new Map();
  for (const f of m.f) {
    // Newell's method copes with any polygon.
    const n = [0, 0, 0];
    const fc = [0, 0, 0];
    for (let i = 0; i < f.v.length; i++) {
      const a = m.v[f.v[i]], b = m.v[f.v[(i + 1) % f.v.length]];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]);
      n[1] += (a[2] - b[2]) * (a[0] + b[0]);
      n[2] += (a[0] - b[0]) * (a[1] + b[1]);
      for (let k = 0; k < 3; k++) fc[k] += a[k] / f.v.length;
    }
    f.n = norm(n);
    f.c = fc;
    // Lathe and box windings are not consistent, so point every normal outward.
    if (f.smooth) {
      const radial = sub(fc, f.axisAt);
      radial[f.axis === 'x' ? 0 : 1] = 0;
      const out = dot(f.n, norm(radial));
      if (Math.abs(out) > 0.05 ? out < 0 : dot(f.n, sub(fc, c)) < 0) f.n = mul(f.n, -1);
      for (const i of f.v) vn[i] = add(vn[i], f.n);
    }
    for (let i = 0; i < f.v.length; i++) {
      const a = f.v[i], b = f.v[(i + 1) % f.v.length];
      const key = a < b ? a + ':' + b : b + ':' + a;
      if (!edges.has(key)) edges.set(key, { a, b, faces: [] });
      edges.get(key).faces.push(f);
    }
  }
  m.vn = vn.map(norm);
  m.e = [...edges.values()];
  return m;
}

// ---------------------------------------------------------------- drawing

export const LIGHT = norm([0.35, 0.8, 0.45]);

// xf: {rot, pos, drot?, d?, pivot?} — a part, or a group sharing a pivot, may
// also tumble.
export const placeVerts = (m, xf) => m.v.map((p) => placePoint(m, xf, p));
export const turnNormal = (xf, n) => apply(xf.rot, xf.drot ? apply(xf.drot, n) : n);
export const placePoint = (m, xf, p) => {
  let q = p;
  if (xf.drot) {
    const o = xf.pivot || m.c;
    q = add(add(apply(xf.drot, sub(p, o)), o), xf.d);
  }
  return add(apply(xf.rot, q), xf.pos);
};

function clipNear(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ina = a.p[2] >= 1, inb = b.p[2] >= 1;
    if (ina) out.push(a);
    if (ina !== inb) {
      const u = (1 - a.p[2]) / (b.p[2] - a.p[2]);
      out.push({
        p: [a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, 1],
        i: a.i + (b.i - a.i) * u, u: a.u + (b.u - a.u) * u, v: a.v + (b.v - a.v) * u,
      });
    }
  }
  return out;
}

// o: {light, ambient, diffuse, spec, ramp (override), tex, alpha, depthOnly,
//     depthColor, noDepth, noDepthWrite, fog, smooth}
export function drawMesh(t, cam, m, xf, o = {}) {
  const world = placeVerts(m, xf);
  const view = world.map((p) => toView(cam, p));
  const L = o.light || LIGHT;
  const amb = o.ambient === undefined ? 0.22 : o.ambient;
  const dif = o.diffuse === undefined ? 0.62 : o.diffuse;
  const spec = o.spec || 0;
  for (const f of m.f) {
    let n = turnNormal(xf, f.n);
    const centre = placePoint(m, xf, f.c);
    const eye = norm(sub(cam.pos, centre));
    const back = dot(n, eye) < 0;
    if (back) n = mul(n, -1);
    const half = norm(add(L, eye));
    const lit = (nn) => {
      let i = amb + dif * Math.max(0, dot(nn, L)) + 0.12 * Math.max(0, nn[1]);
      if (spec) i += spec * Math.max(0, dot(nn, half)) ** 18;
      return Math.min(1, i * f.tone);
    };
    const flat = f.glow ? 0.95 : lit(n);
    const smooth = f.smooth && o.smooth !== false && !f.glow;
    const poly = f.v.map((vi, k) => {
      let i = flat;
      if (smooth) {
        let nn = turnNormal(xf, m.vn[vi]);
        if (back) nn = mul(nn, -1);
        i = lit(nn);
      }
      const uv = f.uv ? f.uv[k] : [0, 0];
      let p = view[vi];
      if (f.lift) p = mul(p, 0.996);
      return { p, i, u: uv[0], v: uv[1] };
    });
    const clipped = clipNear(poly);
    if (clipped.length < 3) continue;
    const pts = clipped.map((q) => {
      const s = project(cam, q.p);
      return { x: s.x, y: s.y, iz: s.iz, i: q.i, u: q.u * s.iz, v: q.v * s.iz };
    });
    const mat = {
      ramp: o.ramp === undefined ? f.ramp : o.ramp,
      tex: f.decal || f.glow ? null : o.tex, alpha: o.alpha, depthOnly: o.depthOnly, depthColor: o.depthColor,
      noDepth: o.noDepth, noDepthWrite: o.noDepthWrite, fog: o.fog,
    };
    for (let k = 1; k + 1 < pts.length; k++) tri(t, pts[0], pts[k], pts[k + 1], mat);
  }
}

// Creases and silhouettes only, so a lathe does not turn into a cage.
export function drawEdges(t, cam, m, xf, color, { test = true, crease = 0.86, dash = 0 } = {}) {
  const world = placeVerts(m, xf);
  const front = new Map();
  const facing = (f) => {
    if (!front.has(f)) front.set(f, dot(turnNormal(xf, f.n), sub(cam.pos, placePoint(m, xf, f.c))) > 0);
    return front.get(f);
  };
  for (const e of m.e) {
    const [f, g] = e.faces;
    let show = !g || e.faces.length > 2;
    if (!show) show = Math.abs(dot(f.n, g.n)) < crease || (f.smooth && facing(f) !== facing(g)) || f.ramp !== g.ramp;
    if (show) line3(t, cam, world[e.a], world[e.b], color, { test, dash });
  }
}

export { R, cross };
