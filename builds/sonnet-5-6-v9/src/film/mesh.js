// Low-poly mesh builders, and drawing a mesh: lit solid, or its edges.
// Units are metres. x is forward, y is up, z is to the right.

import {
  R, tri, line3, add, sub, mul, dot, norm, apply, toView, project, NEAR,
} from './raster.js';

export { R };

const TAU = Math.PI * 2;

export const mesh = () => ({ v: [], f: [] });
const vert = (m, p) => m.v.push(p) - 1;
const face = (m, v, ramp, extra = {}) => m.f.push({ v, ramp, tone: 1, ...extra });

// A surface of revolution. profile is [[along, radius, ramp?, lift?], ...]; a
// ramp applies to the band that starts there, lift moves that ring up.
export function lathe(profile, seg, ramp, { at = [0, 0, 0], axis = 'x', squash = 1, stripes, jitter = 0, smooth = true, turn = 0 } = {}) {
  const m = mesh();
  const point = (s, r, a, n, lift) => {
    const j = jitter ? 1 + Math.sin(n * 12.9898) * jitter : 1;
    const c = Math.cos(a) * r * j, d = Math.sin(a) * r * j;
    if (axis === 'x') return [at[0] + s, at[1] + c * squash + lift, at[2] + d];
    if (axis === 'z') return [at[0] + c * squash, at[1] + d, at[2] + s];
    return [at[0] + c, at[1] + s, at[2] + d * squash];
  };
  const rings = profile.map(([s, r, , lift = 0], i) => (r <= 0
    ? Array(seg).fill(vert(m, point(s, 0, 0, 0, lift)))
    : Array.from({ length: seg }, (_, k) => vert(m, point(s, r, (k / seg) * TAU + turn, i * 31 + k, lift)))));
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      const ids = [rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]];
      const uniq = ids.filter((v, j) => ids.indexOf(v) === j);
      if (uniq.length < 3) continue;
      let c = profile[i][2] === undefined || profile[i][2] === null ? ramp : profile[i][2];
      if (stripes !== undefined && k % 2) c = stripes;
      face(m, uniq, c, { smooth, lathe: true, axis, axisAt: at });
    }
  }
  return m;
}

// A flat shape with a little thickness. plane 'xz' is a wing, 'xy' is a fin,
// 'yz' is a bulkhead. pts are in the plane, `at` is the third coordinate.
export function slab(pts, thick, ramp, { plane = 'xz', at = 0, tone = 1 } = {}) {
  const m = mesh();
  const p3 = ([a, b], o) => (plane === 'xz' ? [a, at + o, b] : plane === 'xy' ? [a, b, at + o] : [at + o, a, b]);
  const top = pts.map((p) => vert(m, p3(p, thick / 2)));
  const bot = pts.map((p) => vert(m, p3(p, -thick / 2)));
  face(m, top, ramp, { tone });
  face(m, bot, ramp, { tone });
  for (let i = 0; i < pts.length; i++) {
    const n = (i + 1) % pts.length;
    face(m, [top[i], top[n], bot[n], bot[i]], ramp, { tone: tone * 0.8 });
  }
  return m;
}

export function box([cx, cy, cz], [sx, sy, sz], ramp, extra = {}) {
  const m = mesh();
  const p = [];
  for (let i = 0; i < 8; i++) p.push(vert(m, [cx + (i & 1 ? sx : -sx) / 2, cy + (i & 2 ? sy : -sy) / 2, cz + (i & 4 ? sz : -sz) / 2]));
  const quad = (a, b, c, d) => face(m, [p[a], p[b], p[c], p[d]], ramp, { ...extra });
  quad(0, 1, 3, 2); quad(4, 5, 7, 6); quad(0, 1, 5, 4); quad(2, 3, 7, 6); quad(0, 2, 6, 4); quad(1, 3, 7, 5);
  return m;
}

// One flat polygon painted on a surface: drawn a hair toward the eye.
export function paint(points, ramp, extra = {}) {
  const m = mesh();
  face(m, points.map((p) => vert(m, p)), ramp, { lift: true, ...extra });
  return m;
}

// A disc or star lying just off a surface. points 0 is a disc.
export function decal([x, y, z], r, ramp, { plane = 'xz', points = 5, inner = 0.42, extra = {} } = {}) {
  const m = mesh();
  const n = points ? points * 2 : 14;
  const c = vert(m, [x, y, z]);
  const rim = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = points && i & 1 ? r * inner : r;
    const u = Math.cos(a) * k, v = Math.sin(a) * k;
    rim.push(vert(m, plane === 'xz' ? [x + u, y, z + v] : plane === 'xy' ? [x + v, y + u, z] : [x, y + u, z + v]));
  }
  for (let i = 0; i < n; i++) face(m, [c, rim[i], rim[(i + 1) % n]], ramp, { lift: true, ...extra });
  return m;
}

export function merge(...list) {
  const m = mesh();
  for (const part of list.flat()) {
    const base = m.v.length;
    for (const p of part.v) m.v.push(p);
    for (const f of part.f) m.f.push({ ...f, v: f.v.map((i) => i + base) });
  }
  return m;
}

// Every vertex and lathe axis through one function.
export const warp = (m, fn) => ({
  v: m.v.map(fn),
  f: m.f.map((f) => (f.axisAt ? { ...f, axisAt: fn(f.axisAt) } : { ...f })),
});
export const mirrorZ = (m) => warp(m, ([x, y, z]) => [x, y, -z]);
export const both = (m) => merge(m, mirrorZ(m));
export const move = (m, [a, b, c]) => warp(m, ([x, y, z]) => [x + a, y + b, z + c]);
export const scale = (m, k, ky = k, kz = k) => warp(m, ([x, y, z]) => [x * k, y * ky, z * kz]);
// Turn about the x axis (a line through y0, z0): cruciform fins, canted tails.
export const spin = (m, angle, y0 = 0, z0 = 0) => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return warp(m, ([x, y, z]) => [x, y0 + (y - y0) * c - (z - z0) * s, z0 + (y - y0) * s + (z - z0) * c]);
};
export const around = (m, n, first = 0) => merge(Array.from({ length: n }, (_, k) => spin(m, first + (k / n) * TAU)));
// Wings that droop (negative) or rise from the root outward.
export const dihedral = (m, degrees, z0 = 0) => {
  const k = Math.tan((degrees * Math.PI) / 180);
  return warp(m, ([x, y, z]) => [x, y + Math.max(0, Math.abs(z) - z0) * k, z]);
};
export const tone = (m, k) => ({ v: m.v, f: m.f.map((f) => ({ ...f, tone: f.tone * k })) });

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
    // Lathe windings are not consistent, so point every normal outward.
    if (f.lathe) {
      const radial = sub(fc, f.axisAt);
      radial['xyz'.indexOf(f.axis)] = 0;
      const out = dot(f.n, norm(radial));
      if (Math.abs(out) > 0.05 ? out < 0 : dot(f.n, sub(fc, c)) < 0) f.n = mul(f.n, -1);
      if (f.smooth) for (const i of f.v) vn[i] = add(vn[i], f.n);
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

// xf: {rot, pos, drot?, d?, pivot?} — a part may also tumble about a pivot.
export const turnNormal = (xf, n) => apply(xf.rot, xf.drot ? apply(xf.drot, n) : n);
export const placePoint = (m, xf, p) => {
  let q = p;
  if (xf.drot) {
    const o = xf.pivot || m.c;
    q = add(add(apply(xf.drot, sub(p, o)), o), xf.d);
  }
  return add(apply(xf.rot, q), xf.pos);
};
export const placeVerts = (m, xf) => m.v.map((p) => placePoint(m, xf, p));

function clipNear(poly) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ina = a.p[2] >= NEAR, inb = b.p[2] >= NEAR;
    if (ina) out.push(a);
    if (ina !== inb) {
      const u = (NEAR - a.p[2]) / (b.p[2] - a.p[2]);
      out.push({
        p: [a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, NEAR],
        i: a.i + (b.i - a.i) * u,
        m: [a.m[0] + (b.m[0] - a.m[0]) * u, a.m[1] + (b.m[1] - a.m[1]) * u, a.m[2] + (b.m[2] - a.m[2]) * u],
      });
    }
  }
  return out;
}

// o: {light, ambient, diffuse, spec, ramp (override), alpha, noDepth,
//     noDepthWrite, tone, tex, fog}
export function drawMesh(t, cam, m, xf, o = {}) {
  const world = placeVerts(m, xf);
  const view = world.map((p) => toView(cam, p));
  const L = o.light || LIGHT;
  const amb = o.ambient === undefined ? 0.22 : o.ambient;
  const dif = o.diffuse === undefined ? 0.62 : o.diffuse;
  const spec = o.spec || 0;
  const dim = o.tone === undefined ? 1 : o.tone;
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
      return Math.min(1, i * f.tone * dim);
    };
    const flat = f.glow ? 0.95 : lit(n);
    const poly = f.v.map((vi) => {
      let i = flat;
      if (f.smooth && !f.glow) {
        let nn = turnNormal(xf, m.vn[vi]);
        if (back) nn = mul(nn, -1);
        i = lit(nn);
      }
      let p = view[vi];
      if (f.lift) p = mul(p, f.lift === true ? 0.995 : f.lift);
      return { p, i, m: m.v[vi] };
    });
    const clipped = clipNear(poly);
    if (clipped.length < 3) continue;
    const pts = clipped.map((q) => {
      const s = project(cam, q.p);
      return { x: s.x, y: s.y, iz: s.iz, i: q.i, a: q.m[0] * s.iz, b: q.m[1] * s.iz, c: q.m[2] * s.iz };
    });
    const mat = {
      ramp: o.ramp === undefined ? f.ramp : o.ramp, alpha: o.alpha, noDepth: o.noDepth, noDepthWrite: o.noDepthWrite,
      tex: f.lift || f.glow || f.plain ? null : o.tex, fog: o.fog,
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
    if (f.lift) continue;
    let show = !g || e.faces.length > 2;
    if (!show) show = Math.abs(dot(f.n, g.n)) < crease || (f.smooth && facing(f) !== facing(g)) || f.ramp !== g.ramp;
    if (show) line3(t, cam, world[e.a], world[e.b], color, { test, dash });
  }
}

// ---------------------------------------------------------------- models

// A model is named parts, so it can be X-rayed and come to pieces; `inner` is
// what only the X-ray sees. Size is worked out from the parts.
export const part = (name, ...meshes) => ({ name, mesh: finalize(merge(...meshes)) });

export function model(parts, extra = {}) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    for (const v of p.mesh.v) {
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], v[k]);
        hi[k] = Math.max(hi[k], v[k]);
      }
    }
  }
  const size = sub(hi, lo);
  return {
    inner: [], chutes: 0, exhaust: [], lo, hi, size,
    centre: mul(add(lo, hi), 0.5),
    radius: Math.max(...size) / 2,
    ...extra, parts,
  };
}
