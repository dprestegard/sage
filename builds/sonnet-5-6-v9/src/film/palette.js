// The films' colours: 14 ramps of 16 shades, at palette indices 32 to 255 of
// the game's own framebuffer. The console's 24 colours stay below them.

export const FILM_BASE = 32;

export const R = {
  NIGHT: 0, ALU: 1, DARK: 2, RED: 3, WHITE: 4, GLASS: 5, FIRE: 6, SMOKE: 7,
  SKY: 8, SOIL: 9, OLIVE: 10, PINK: 11, FIELD: 12, AMBER: 13,
};
const NAMES = Object.keys(R);

const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

// 224 hex colours from the stops of each ramp.
function build(ramps) {
  const out = [];
  for (const name of NAMES) {
    const stops = ramps[name];
    for (let s = 0; s < 16; s++) {
      const f = (s / 15) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      const a = hex(stops[i]);
      const b = hex(stops[i + 1]);
      out.push(toHex([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * (f - i))));
    }
  }
  return out;
}

// Gun camera, 1993: what every airframe and fireball is made of.
const METAL = {
  NIGHT: ['#000000', '#0a0806'],
  ALU: ['#15120f', '#3b3833', '#696760', '#99988c', '#cdc6b1', '#fff3d6'],
  DARK: ['#0a0908', '#1c1a18', '#34312c', '#524d45', '#787064', '#a0968a'],
  RED: ['#1a0604', '#4e100a', '#852012', '#b83a20', '#e06c40', '#ffb488'],
  WHITE: ['#2a2620', '#676155', '#a49c8c', '#d8ceb8', '#f6ecd6', '#ffffff'],
  GLASS: ['#0a1018', '#223646', '#426276', '#7496aa', '#b8d4de', '#fff8e0'],
  FIRE: ['#1c0400', '#6a1600', '#c24008', '#f88410', '#ffd048', '#fffdf0'],
  SMOKE: ['#1a1614', '#453e3a', '#736a64', '#a89c92', '#dccfc0', '#fff0dc'],
  PINK: ['#1c0818', '#4e1844', '#8c307a', '#c85ca6', '#f49cc8', '#ffe0e4'],
  AMBER: ['#140a00', '#523200', '#9e6a08', '#e0a020', '#ffd460', '#fff0bc'],
};

// The evening over Michigan, and the dawn over the Moscow district.
export const GUNCAM = {
  usa: {
    colors: build({
      ...METAL,
      SKY: ['#24355c', '#46608e', '#7d8aa6', '#bda29c', '#e9c096', '#fce6ba'],
      SOIL: ['#1e1208', '#452e18', '#6d4e2e', '#977448', '#c29d66', '#e4ca90'],
      OLIVE: ['#0d0f09', '#222917', '#3b4527', '#59653b', '#808a57', '#b0b880'],
      FIELD: ['#10160a', '#263416', '#435624', '#657832', '#8c9446', '#bab668'],
    }),
    haze: '#dbb99a',
  },
  ussr: {
    colors: build({
      ...METAL,
      SKY: ['#1c2244', '#3a4470', '#6c7298', '#a890a4', '#e2aa9e', '#ffdcc4'],
      SOIL: ['#17100e', '#33241e', '#54403a', '#7a6254', '#a48a78', '#ccb4a0'],
      OLIVE: ['#070c0c', '#112018', '#1e3428', '#31503c', '#4e7058', '#78967c'],
      FIELD: ['#3a4258', '#69748e', '#97a2b8', '#bfc8da', '#dee4ee', '#fbfbff'],
    }),
    haze: '#d2b4bc',
  },
};

// The ordnance report: a blueprint. NIGHT is its paper and grid.
export const DOSSIER = build({
  NIGHT: ['#08182e', '#0e2a50', '#1c4a84', '#3f7cbc', '#8cc2ec', '#eaf7ff'],
  ALU: ['#08182e', '#1c4a84', '#3f7cbc', '#8cc2ec', '#eaf7ff'],
  DARK: ['#08182e', '#14365f', '#2a5a90', '#5a8cc0', '#a8ccec'],
  RED: ['#08182e', '#5a1020', '#b82430', '#ff5a44', '#ffd4c4'],
  WHITE: ['#08182e', '#34587e', '#7898ba', '#c2d8ee', '#ffffff'],
  GLASS: ['#08182e', '#12506a', '#2a9ab0', '#90f0f8', '#ffffff'],
  FIRE: ['#08182e', '#6a1800', '#d05008', '#ffa020', '#ffe870', '#ffffff'],
  SMOKE: ['#08182e', '#22406a', '#46668e', '#7a96b8', '#b0c6dc'],
  SKY: ['#08182e', '#14365f', '#2a5a90', '#8cc2ec'],
  SOIL: ['#08182e', '#3a3a30', '#70684c', '#b0a070', '#f0e0b0'],
  OLIVE: ['#08182e', '#155058', '#2c8a88', '#64c8b8', '#d0fff0'],
  PINK: ['#08182e', '#4a1c60', '#9a3a98', '#f070c8', '#ffd8f4'],
  FIELD: ['#08182e', '#125a40', '#28a060', '#70e090', '#e0ffe0'],
  AMBER: ['#08182e', '#5a3a08', '#b07810', '#ffb830', '#ffeca8'],
});

// Doom-style colormaps: for each level of haze, which film colour each film
// colour becomes. Indices are palette indices.
export function hazeMaps(colors, hazeHex, levels = 10, max = 0.88) {
  const rgb = colors.map(hex);
  const haze = hex(hazeHex);
  return Array.from({ length: levels }, (_, l) => {
    const k = (l / (levels - 1)) * max;
    const map = new Uint8Array(256);
    for (let i = 0; i < 256; i++) map[i] = i;
    rgb.forEach((c, i) => {
      const want = [0, 1, 2].map((n) => c[n] + (haze[n] - c[n]) * k);
      let best = i;
      let bd = Infinity;
      rgb.forEach((o, j) => {
        const d = (o[0] - want[0]) ** 2 * 2 + (o[1] - want[1]) ** 2 * 4 + (o[2] - want[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      });
      map[FILM_BASE + i] = FILM_BASE + best;
    });
    return map;
  });
}
