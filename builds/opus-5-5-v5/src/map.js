// The ground picture: scope geometry, cities, bases, missile sites, outlying radar
// sites and the faint coast and Great Lakes overlay. No DOM; the simulation uses it.
//
// The scope is centred on southern Michigan. Real places are projected (degrees of
// longitude squeezed by cos 42.5 deg) and then warped so the six cities sit at 55-80%
// of the scope radius and stay apart. The coastline goes through the same warp, so
// Boston and New York stay on the water.

export const SCOPE = { cx: 240, cy: 240, r: 230 };
export const AREA = { x: 0, y: 0, w: 480, h: 480 };
export const K = SCOPE.r / 146; // sonnet-5-5 measured everything on a 146-px scope

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const C_LAT = 42.5;
const C_LON = -84.5;
const SQUEEZE = Math.cos(C_LAT * DEG);

// Real-world anchors (screen angle in degrees, y down) and where each city goes.
const ANCHORS = [
  // name, lat, lon, screen angle (deg), fraction of R
  ['DULUTH', 46.78, -92.1, -142, 0.72],
  ['BOSTON', 42.36, -71.06, -25, 0.78],
  ['NEW YORK', 40.71, -74.0, 12, 0.74],
  ['WASHINGTON', 38.9, -77.04, 45, 0.62],
  ['ST. LOUIS', 38.63, -90.2, 137, 0.6],
  ['OMAHA', 41.26, -95.94, 171.5, 0.78],
];

function project(lat, lon) {
  const x = (lon - C_LON) * SQUEEZE;
  const y = -(lat - C_LAT);
  return { a: Math.atan2(y, x), d: Math.hypot(x, y) };
}

// Piecewise-linear warp of bearing and of scale, keyed on the anchors' real bearings.
const WARP = (() => {
  const pts = ANCHORS.map(([, lat, lon, ang, frac]) => {
    const p = project(lat, lon);
    return { real: p.a, screen: ang * DEG, scale: (frac * SCOPE.r) / p.d };
  }).sort((a, b) => a.real - b.real);
  // wrap around so every bearing falls between two anchors
  const first = pts[0];
  const last = pts[pts.length - 1];
  return [
    { real: last.real - TAU, screen: last.screen - TAU, scale: last.scale },
    ...pts,
    { real: first.real + TAU, screen: first.screen + TAU, scale: first.scale },
  ];
})();

export function toScope(lat, lon) {
  const p = project(lat, lon);
  let a = p.a;
  if (a < WARP[0].real) a += TAU;
  if (a > WARP[WARP.length - 1].real) a -= TAU;
  let i = 0;
  while (i < WARP.length - 2 && a > WARP[i + 1].real) i++;
  const lo = WARP[i];
  const hi = WARP[i + 1];
  const u = (a - lo.real) / (hi.real - lo.real || 1);
  const ang = lo.screen + (hi.screen - lo.screen) * u;
  const scale = lo.scale + (hi.scale - lo.scale) * u;
  const d = p.d * scale;
  return { x: SCOPE.cx + Math.cos(ang) * d, y: SCOPE.cy + Math.sin(ang) * d };
}

const polar = (deg, frac) => ({
  x: SCOPE.cx + Math.cos(deg * DEG) * frac * SCOPE.r,
  y: SCOPE.cy + Math.sin(deg * DEG) * frac * SCOPE.r,
});

export const CITY_DEFS = ANCHORS.map(([name, , , ang, frac]) => ({ name, ...polar(ang, frac) }));

// Fighter bases: one on Cape Cod, one outside Detroit.
export const BASE_DEFS = [
  { name: 'OTIS', short: 'OTIS', ...polar(-6, 0.5) },
  { name: 'SELFRIDGE', short: 'SELF', ...polar(-60, 0.16) },
];

// Missile sites: every city is inside one site's reach, most of the rim is not.
export const MISSILE_RANGE = 0.58 * SCOPE.r;
export const SITE_DEFS = [
  { name: 'EAST SITE', short: 'EAST', ...polar(14, 0.46) },
  { name: 'WEST SITE', short: 'WEST', ...polar(152, 0.44) },
  { name: 'NORTH SITE', short: 'NORTH', ...polar(-128, 0.42) },
];

// Outlying radar sites. Each feeds one wedge of the scope over a telephone modem.
export const RADAR_DEFS = [
  { name: 'CALUMET', short: 'CAL', ...polar(-104, 0.86), bearing: -104 },
  { name: 'NORTH BAY', short: 'NBY', ...polar(-44, 0.88), bearing: -44 },
  { name: 'LOCKPORT', short: 'LKP', ...polar(28, 0.88), bearing: 28 },
  { name: 'SOMERSET', short: 'SOM', ...polar(96, 0.84), bearing: 96 },
  { name: 'OSCEOLA', short: 'OSC', ...polar(-170, 0.9), bearing: -170 },
].map((r) => ({ ...r, bearingRad: ((r.bearing * DEG) + TAU) % TAU }));

// Which radar site's wedge a bearing (radians, 0..TAU) belongs to: the nearest by angle.
export function radarForBearing(a) {
  let best = 0;
  let bd = Infinity;
  RADAR_DEFS.forEach((r, i) => {
    let d = Math.abs(a - r.bearingRad) % TAU;
    if (d > Math.PI) d = TAU - d;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// Wedge edges for a radar site, as [start, width] in radians (clockwise).
export function radarWedge(i) {
  const n = RADAR_DEFS.length;
  const sorted = RADAR_DEFS.map((r, j) => ({ a: r.bearingRad, j })).sort((p, q) => p.a - q.a);
  const k = sorted.findIndex((s) => s.j === i);
  const prev = sorted[(k - 1 + n) % n].a;
  const next = sorted[(k + 1) % n].a;
  const me = sorted[k].a;
  const lo = me - (((me - prev) + TAU) % TAU) / 2;
  const hi = me + (((next - me) + TAU) % TAU) / 2;
  return { a0: (lo + TAU * 2) % TAU, width: hi - lo };
}

// ---------------------------------------------------------------- coastline

// Rough outlines as [lat, lon] pairs. Hand-traced, generous with the eraser.
const RAW = {
  superior: [
    [46.72, -92.1], [47.3, -91.3], [47.9, -89.9], [48.4, -89.2], [48.8, -88.1], [48.65, -86.6],
    [47.95, -84.9], [47.1, -84.65], [46.5, -84.45], [46.7, -85.5], [46.45, -86.6], [46.55, -87.4],
    [46.95, -87.9], [47.45, -87.85], [47.0, -88.5], [46.85, -89.6], [46.6, -90.6], [46.72, -92.1],
  ],
  michigan: [
    [45.85, -84.75], [45.95, -85.9], [45.65, -86.8], [45.1, -87.4], [44.4, -87.55], [43.4, -87.85],
    [42.6, -87.8], [41.85, -87.6], [41.62, -87.3], [41.75, -86.7], [42.4, -86.3], [43.2, -86.3],
    [43.9, -86.45], [44.6, -86.2], [45.05, -85.6], [45.4, -85.0], [45.85, -84.75],
  ],
  huron: [
    [45.85, -84.6], [45.35, -83.5], [44.7, -83.3], [44.0, -83.55], [43.62, -83.9], [43.95, -83.05],
    [44.0, -82.7], [43.0, -82.42], [43.3, -81.72], [44.0, -81.7], [44.65, -81.3], [45.25, -81.65],
    [44.85, -80.75], [44.6, -79.95], [45.3, -80.1], [45.9, -80.85], [46.1, -81.8], [46.2, -83.1],
    [46.0, -83.9], [45.85, -84.6],
  ],
  erie: [
    [42.88, -78.9], [42.45, -79.4], [42.12, -80.1], [41.72, -81.3], [41.48, -81.75], [41.42, -82.6],
    [41.7, -83.45], [42.08, -83.15], [42.02, -82.5], [42.58, -81.4], [42.62, -80.4], [42.88, -79.55],
    [42.88, -78.9],
  ],
  ontario: [
    [43.25, -79.8], [43.65, -79.38], [43.95, -78.5], [43.95, -77.3], [44.2, -76.45], [43.48, -76.25],
    [43.28, -77.5], [43.32, -78.7], [43.25, -79.8],
  ],
  stlawrence: [[44.2, -76.45], [44.9, -75.0], [45.5, -73.6], [46.8, -71.2], [47.6, -69.9], [48.6, -68.4]],
  coast: [
    [47.6, -64.8], [46.2, -64.0], [45.3, -65.9], [45.1, -67.0], [44.4, -68.2], [43.65, -70.25],
    [42.98, -70.7], [42.62, -70.62], [42.36, -71.04], [41.95, -70.6], [41.75, -70.48],
    [42.05, -70.18], [41.67, -69.95], [41.58, -70.6], [41.48, -71.3], [41.3, -72.1], [41.22, -73.05],
    [40.85, -73.8], [40.7, -74.02], [40.45, -74.0], [39.9, -74.1], [39.35, -74.45], [38.95, -74.9],
    [39.3, -75.42], [38.78, -75.1], [38.3, -75.1], [37.5, -75.65], [37.12, -75.95], [36.95, -76.0],
    [36.5, -75.88], [35.25, -75.52], [34.7, -76.6], [34.22, -77.8], [33.85, -78.05], [33.4, -79.1],
    [32.76, -79.9], [32.05, -80.85], [31.0, -81.4],
  ],
  longisland: [[40.6, -74.0], [40.62, -73.4], [40.85, -72.5], [41.07, -71.86], [41.0, -72.4], [40.95, -73.2], [40.8, -73.75]],
  chesapeake: [[37.0, -76.3], [37.5, -76.3], [38.0, -76.32], [38.55, -76.45], [39.25, -76.55], [39.55, -76.05]],
  jamesbay: [[54.5, -79.6], [53.2, -79.0], [52.0, -78.75], [51.25, -79.2], [51.35, -80.3], [52.2, -81.3], [53.0, -82.2], [54.0, -82.4]],
};

// Polylines already in scope coordinates.
export const COAST = Object.values(RAW).map((pts) => pts.map(([lat, lon]) => toScope(lat, lon)));

export const DEG2RAD = DEG;
