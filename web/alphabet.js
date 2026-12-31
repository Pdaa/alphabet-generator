/* Alphabet Generator: geometry. No DOM in here, so the tests run it in Node.
   A letter is a set of lines (a skeleton, or the outlines of a font). Every fin is an echo of those lines at a multiple of
   the fin spacing, so the whole tile follows from one distance field:
     letter lines -> distance field on a grid -> fin contours (marching squares) -> one closed mesh. All sizes in mm. */
import earcut from './vendor/earcut.js';

/* ---------- settings ---------- */
export const DEFAULTS = {
  text: 'LOVE', font: 'geo',
  bowl: 1, corner: 0, cut: 'round', waist: 0.5, arch: 0, slant: 0, aspect: 1,          // drawn fonts
  weight: 1, solid: 0, size: 1, shiftX: 0, shiftY: 0, stretch: 0,                      // the letter in its tile
  pitch: 2.95, fin: 1, wobble: 0, waves: 3, seed: 1,                                   // fins
  profile: 'peak', top: 20, step: 2, low: 0, period: 6,                                // heights (from the bed)
  layout: 'tiles', shape: 'square', tile: 50, base: 2, bevel: 0.8, echoes: 3, gap: 6, perRow: 7, spacing: 9,
  lineWidth: 0.4, layerHeight: 0.2,
};
export const CUTS = ['round', 'cut'], PROFILES = ['peak', 'valley', 'flat', 'wave'], LAYOUTS = ['tiles', 'plate'];
export const TILE_SHAPES = ['square', 'rounded', 'circle', 'hexagon', 'letter'];
export const LIMITS = {
  bowl: [0, 1], corner: [0, 1], waist: [0.25, 0.75], arch: [0, 1], slant: [-30, 30], aspect: [0.3, 1.4],
  weight: [1, 6], solid: [0, 1], size: [0.3, 1.8], shiftX: [-0.5, 0.5], shiftY: [-0.5, 0.5], stretch: [0, 1],
  pitch: [1.2, 8], fin: [0.4, 5], wobble: [0, 3], waves: [1, 8], seed: [1, 999],
  top: [2, 60], step: [0, 6], low: [0, 30], period: [2, 12],
  tile: [20, 200], base: [0.6, 10], bevel: [0, 3], echoes: [1, 12], gap: [1, 20], perRow: [1, 15], spacing: [0, 40],
  lineWidth: [0.2, 1.2], layerHeight: [0.08, 0.6],
};

/* Drawn fonts: one skeleton alphabet; the style settings make the font. */
export const DRAWN = {
  geo:     { name: 'Geo',     bowl: 1,    corner: 0,    cut: 'round', waist: 0.5,  arch: 0, slant: 0,  aspect: 1 },
  block:   { name: 'Block',   bowl: 0,    corner: 0,    cut: 'round', waist: 0.5,  arch: 1, slant: 0,  aspect: 1 },
  soft:    { name: 'Soft',    bowl: 0.6,  corner: 0.45, cut: 'round', waist: 0.5,  arch: 1, slant: 0,  aspect: 0.9 },
  chisel:  { name: 'Chisel',  bowl: 0.55, corner: 0,    cut: 'cut',   waist: 0.5,  arch: 0, slant: 0,  aspect: 1 },
  deco:    { name: 'Deco',    bowl: 1,    corner: 0,    cut: 'round', waist: 0.3,  arch: 0, slant: 0,  aspect: 0.7 },
  skyline: { name: 'Skyline', bowl: 0.8,  corner: 0.2,  cut: 'round', waist: 0.7,  arch: 1, slant: 0,  aspect: 0.5 },
  speed:   { name: 'Speed',   bowl: 0.5,  corner: 0.15, cut: 'cut',   waist: 0.45, arch: 1, slant: 14, aspect: 0.85 },
  diamond: { name: 'Diamond', bowl: 1,    corner: 0,    cut: 'cut',   waist: 0.5,  arch: 0, slant: 0,  aspect: 1 },
  pill:    { name: 'Pill',    bowl: 1,    corner: 1,    cut: 'round', waist: 0.5,  arch: 1, slant: 0,  aspect: 0.55 },
  retro:   { name: 'Retro',   bowl: 0.4,  corner: 0.4,  cut: 'round', waist: 0.68, arch: 1, slant: 0,  aspect: 0.85 },
  swing:   { name: 'Swing',   bowl: 1,    corner: 0,    cut: 'round', waist: 0.4,  arch: 0, slant: 12, aspect: 0.8 },
  tower:   { name: 'Tower',   bowl: 0,    corner: 0,    cut: 'round', waist: 0.75, arch: 1, slant: 0,  aspect: 0.45 },
};
export const GROUPS = {
  'bold': { 'heros-bold': 'Helvetica-like Bold', roboto: 'Roboto', 'roboto-bold': 'Roboto Bold', 'bebas-neue': 'Bebas', anton: 'Anton', oswald: 'Oswald', poppins: 'Poppins', 'archivo-black': 'Archivo Black', 'russo-one': 'Russo', 'passion-one': 'Passion', 'fugaz-one': 'Fugaz', graduate: 'Graduate' },
  'round and fun': { fredoka: 'Fredoka', 'baloo-2': 'Baloo', comfortaa: 'Comfortaa', righteous: 'Righteous', 'titan-one': 'Titan', chango: 'Chango', 'bowlby-one': 'Bowlby', bangers: 'Bangers', shrikhand: 'Shrikhand' },
  'tech and pixel': { orbitron: 'Orbitron', audiowide: 'Audiowide', michroma: 'Michroma', 'chakra-petch': 'Chakra Petch', bungee: 'Bungee', 'press-start-2p': 'Pixel', silkscreen: 'Silkscreen', vt323: 'Terminal' },
  'classic and slab': { 'abril-fatface': 'Abril', 'playfair-display': 'Playfair', 'rozha-one': 'Rozha', cinzel: 'Cinzel', limelight: 'Limelight', 'alfa-slab-one': 'Alfa Slab', rye: 'Rye' },
  'handwritten': { lobster: 'Lobster', pacifico: 'Pacifico', 'oleo-script': 'Oleo Script', 'kaushan-script': 'Kaushan', 'caveat-brush': 'Caveat Brush', 'berkshire-swash': 'Berkshire' },
  'special': { unifrakturcook: 'Fraktur', 'uncial-antiqua': 'Uncial', creepster: 'Creepster', 'stardos-stencil': 'Stencil', 'black-ops-one': 'Black Ops' },
};
export const OUTLINE = Object.assign({}, ...Object.values(GROUPS));
export const isDrawn = p => p.font in DRAWN;

/** Any numbers in, settings that build out. */
export function clean(q) {
  const p = { ...DEFAULTS, ...q };
  for (const k in LIMITS) { const v = Number(p[k]); p[k] = Number.isFinite(v) ? Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v)) : DEFAULTS[k]; }
  for (const k of ['weight', 'perRow', 'echoes', 'period', 'waves', 'seed', 'arch', 'solid', 'stretch']) p[k] = Math.round(p[k]);
  for (const [k, list] of [['cut', CUTS], ['profile', PROFILES], ['layout', LAYOUTS], ['shape', TILE_SHAPES]]) if (!list.includes(p[k])) p[k] = DEFAULTS[k];
  p.text = String(p.text).slice(0, 120);
  p.fin = Math.min(p.fin, p.pitch - 0.4);
  p.bevel = Math.min(p.bevel, p.base - 0.2);
  p.top = Math.max(p.top, p.low, p.base + 0.4);
  return p;
}

/* ---------- the drawn alphabet ----------
   Box 0..1 both ways, y up. Points are [x, y, kind]: 'r' = bowl (follows "Bowls"), 's' = stem corner (follows "Corners"),
   a number = always at least this round. {c: true} closes the line; cut(x, y) removes part of it. */
const O_ = (x0 = 0, x1 = 1, y0 = 0, y1 = 1) => ({ c: 1, p: [[x0, y0, 'r'], [x0, y1, 'r'], [x1, y1, 'r'], [x1, y0, 'r']] });
const L_ = (...p) => ({ p });
const dot = (x, y) => L_([x, y], [x, y + 0.02]);
function letter(ch, h, arch) {
  const r = 'r', s = 's';
  switch (ch) {
    case 'A': return arch ? [L_([0, 0], [0, 1, r], [1, 1, r], [1, 0]), L_([0, h], [1, h])]
      : [L_([0, 0], [0.5, 1, s], [1, 0]), L_([h * 0.5, h], [1 - h * 0.5, h])];
    case 'B': return [{ c: 1, p: [[0, h], [0, 1, s], [0.88, 1, r], [0.88, h, r]] }, { c: 1, p: [[0, 0, s], [0, h], [1, h, r], [1, 0, r]] }];
    case 'C': return [{ ...O_(), cut: (x, y) => x > 0.5 && Math.abs(y - 0.5) < 0.22 }];
    case 'D': return [{ c: 1, p: [[0, 0, s], [0, 1, s], [1, 1, 0.22], [1, 0, 0.22]] }];
    case 'E': return [L_([1, 1], [0, 1, s], [0, 0, s], [1, 0]), L_([0, h], [1, h])];
    case 'F': return [L_([1, 1], [0, 1, s], [0, 0]), L_([0, h], [1, h])];
    case 'G': return [{ ...O_(), cut: (x, y) => x > 0.5 && y > h && y < Math.max(0.74, h + 0.16), bar: [0.5, h] }];
    case 'H': return [L_([0, 0], [0, 1]), L_([1, 0], [1, 1]), L_([0, h], [1, h])];
    case 'I': return [L_([0.5, 0], [0.5, 1])];
    case 'J': return [L_([1, 1], [1, 0, r], [0, 0, r], [0, 0.5])];
    case 'K': return [L_([0, 0], [0, 1]), L_([1, 1], [0, h], [1, 0])];
    case 'L': return [L_([0, 1], [0, 0, s], [1, 0])];
    case 'M': return arch ? [L_([0, 0], [0, 1, r], [1, 1, r], [1, 0]), L_([0.5, 1], [0.5, 1 - h])] : [L_([0, 0], [0, 1], [0.5, 0], [1, 1], [1, 0])];
    case 'N': return arch ? [L_([0, 0], [0, 1, s], [1, 1, r], [1, 0])] : [L_([0, 0], [0, 1], [1, 0], [1, 1])];
    case 'O': return [O_()];
    case 'P': return [L_([0, 0], [0, 1, s], [1, 1, r], [1, h, r], [0, h])];
    case 'Q': return [O_(), L_([0.5, 0.5], [1, 0])];
    case 'R': return [L_([0, 0], [0, 1, s], [1, 1, r], [1, h, r], [0, h]), L_([0.5, h], [1, 0])];
    case 'S': return [L_([1, 1], [0, 1, 0.12], [0, h, 0.12], [1, h, 0.12], [1, 0, 0.12], [0, 0])];
    case 'T': return [L_([0, 1], [1, 1]), L_([0.5, 1], [0.5, 0])];
    case 'U': return [L_([0, 1], [0, 0, r], [1, 0, r], [1, 1])];
    case 'V': return [L_([0, 1], [0.5, 0, s], [1, 1])];
    case 'W': return arch ? [L_([0, 1], [0, 0, r], [1, 0, r], [1, 1]), L_([0.5, 0], [0.5, h])] : [L_([0, 1], [0, 0], [0.5, 1], [1, 0], [1, 1])];
    case 'X': return [L_([0, 0], [1, 1]), L_([0, 1], [1, 0])];
    case 'Y': return arch ? [L_([0, 1], [0, h, r], [1, h, r], [1, 1]), L_([0.5, h], [0.5, 0])] : [L_([0, 1], [0.5, h], [1, 1]), L_([0.5, h], [0.5, 0])];
    case 'Z': return [L_([0, 1], [1, 1, s], [0, 0, s], [1, 0])];
    case 'Æ': return [L_([0, 0], [0.5, 1], [1, 1]), L_([0.5, 1], [0.5, 0], [1, 0]), L_([h * 0.5, h], [1, h])];
    case 'Ø': return [O_(), L_([0, 0], [1, 1])];
    case 'Å': { const a = letter('A', h, arch).map(q => ({ ...q, p: q.p.map(([x, y, k]) => [x, y * 0.72, k]) })); return [...a, { c: 1, ring: [0.5, 0.86, 0.14], p: [] }]; }
    case '0': return [O_(0.14, 0.86), L_([0.5, 0.42], [0.5, 0.58])];
    case '1': return [L_([0.22, 0.74], [0.5, 1], [0.5, 0]), L_([0.2, 0], [0.8, 0])];
    case '2': return [L_([0, 1], [1, 1, r], [1, h, r], [0, h, r], [0, 0], [1, 0])];
    case '3': return [L_([0, 1], [1, 1, r], [1, h, r], [0.3, h]), L_([0.3, h], [1, h, r], [1, 0, r], [0, 0])];
    case '4': return [L_([0.72, 0], [0.72, 1], [0, 0.3], [1, 0.3])];
    case '5': return [L_([1, 1], [0, 1], [0, h], [1, h, r], [1, 0, r], [0, 0])];
    case '6': return [O_(0, 1, 0, h), L_([1, 1], [0, 1, r], [0, h / 2])];
    case '7': return [L_([0, 1], [1, 1], [0.3, 0])];
    case '8': return [O_(0.08, 0.92, h, 1), O_(0, 1, 0, h)];
    case '9': return [O_(0, 1, h, 1), L_([0, 0], [1, 0, r], [1, (1 + h) / 2])];
    case '&': return [L_([1, 0], [0.18, 0.76, 0.1], [0.18, 1, 0.1], [0.7, 1, 0.1], [0.7, 0.72, 0.1], [0, 0.42, 0.1], [0, 0, 0.1], [0.62, 0, 0.1], [1, 0.42])];
    case '?': return [L_([0, 1], [1, 1, r], [1, 0.45, r], [0.5, 0.45], [0.5, 0.24]), dot(0.5, 0)];
    case '!': return [L_([0.5, 1], [0.5, 0.26]), dot(0.5, 0)];
    case '.': return [dot(0.5, 0)];
    case ',': return [L_([0.55, 0.08], [0.45, -0.06])];
    case ':': return [dot(0.5, 0.2), dot(0.5, 0.78)];
    case '-': case '–': return [L_([0, 0.5], [1, 0.5])];
    case '_': return [L_([0, 0], [1, 0])];
    case '+': return [L_([0, 0.5], [1, 0.5]), L_([0.5, 0], [0.5, 1])];
    case '=': return [L_([0, 0.32], [1, 0.32]), L_([0, 0.68], [1, 0.68])];
    case '/': return [L_([0, 0], [1, 1])];
    case '#': return [L_([0.3, 0], [0.3, 1]), L_([0.7, 0], [0.7, 1]), L_([0, 0.3], [1, 0.3]), L_([0, 0.7], [1, 0.7])];
    case '%': return [L_([0, 0], [1, 1]), { c: 1, ring: [0.2, 0.8, 0.16], p: [] }, { c: 1, ring: [0.8, 0.2, 0.16], p: [] }];
    case '(': return [L_([0.7, 1], [0.3, 0.72, 0.3], [0.3, 0.28, 0.3], [0.7, 0])];
    case ')': return [L_([0.3, 1], [0.7, 0.72, 0.3], [0.7, 0.28, 0.3], [0.3, 0])];
    case "'": case '’': return [L_([0.5, 1], [0.5, 0.74])];
    case '"': case '”': return [L_([0.35, 1], [0.35, 0.74]), L_([0.65, 1], [0.65, 0.74])];
    case '*': return [0, 1, 2].map(i => { const a = Math.PI / 2 + i * Math.PI / 3, x = Math.cos(a) / 2, y = Math.sin(a) / 2; return L_([0.5 - x, 0.5 - y], [0.5 + x, 0.5 + y]); });
    case '♥': return [{ c: 1, p: [[0.5, 0], [0, 0.55, 0.25], [0, 1, 0.25], [0.5, 1, 0.25], [0.5, 0.74], [0.5, 1, 0.25], [1, 1, 0.25], [1, 0.55, 0.25]] }];
  }
  return null;
}

/** Round (or cut) the corners of a line. rad[i] = wanted radius in mm. */
function fillet(pts, rad, closed, cut) {
  const n = pts.length, out = [];
  const len = i => { const a = pts[i], b = pts[(i + 1) % n]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    if (!rad[i] || (!closed && (i === 0 || i === n - 1))) { out.push(p); continue; }
    const la = len((i + n - 1) % n), lb = len(i);
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const ang = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1])));   // inside angle
    if (ang > Math.PI - 0.01 || ang < 0.01) { out.push(p); continue; }
    const share = j => rad[j] && (closed || (j > 0 && j < n - 1)) ? 0.5 : 1;            // two round ends share the piece between them
    const t = Math.min(rad[i] / Math.tan(ang / 2), la * share((i + n - 1) % n), lb * share((i + 1) % n), ang < 1.4 ? Math.min(la, lb) * 0.28 : Infinity);   // sharp points (V, A, Z) keep most of their legs
    const A = [p[0] + ua[0] * t, p[1] + ua[1] * t], B = [p[0] + ub[0] * t, p[1] + ub[1] * t];
    if (cut === 'cut') { out.push(A, B); continue; }
    const r = t * Math.tan(ang / 2), m = r / Math.sin(ang / 2), ux = ua[0] + ub[0], uy = ua[1] + ub[1], ul = Math.hypot(ux, uy);
    const cx = p[0] + ux / ul * m, cy = p[1] + uy / ul * m;
    let a0 = Math.atan2(A[1] - cy, A[0] - cx), d = Math.atan2(B[1] - cy, B[0] - cx) - a0;
    if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(d) / Math.min(0.2, 2 * Math.acos(1 - Math.min(0.5, 0.004 / Math.max(r, 0.01))))));
    for (let q = 0; q <= k; q++) out.push([cx + r * Math.cos(a0 + d * q / k), cy + r * Math.sin(a0 + d * q / k)]);
  }
  return out;
}

const PLAIN = { '“': '"', '‘': "'", '—': '-' };
/** The lines of a drawn letter as polylines in mm, w x h, from 0,0. null: not in the alphabet. */
export function drawnLetter(ch, p, w, h) {
  let c = ch.toUpperCase(); c = PLAIN[c] || c;
  let L = letter(c, p.waist, p.arch);
  if (!L) { c = c.normalize('NFD')[0]; L = letter(c, p.waist, p.arch); }   // É -> E
  if (!L) return null;
  const R = Math.min(w, h) / 2, lines = [];
  for (const s of L) {
    if (s.ring) {
      const [x, y, r] = s.ring, q = []; for (let i = 0; i <= 96; i++) q.push([x * w + r * h * Math.cos(i * Math.PI / 48), y * h + r * h * Math.sin(i * Math.PI / 48)]);
      lines.push(q); continue;
    }
    const pts = s.p.map(([x, y]) => [x * w, y * h]);
    const rad = s.p.map(([, , k]) => k === 'r' ? p.bowl * R : k === 's' ? p.corner * R : k ? Math.max(k, p.bowl / 2) * 2 * R : 0);
    let q = fillet(pts, rad, !!s.c, p.cut);
    if (s.c) q.push(q[0]);
    if (s.cut) {   // take a piece out: chop finely, keep the rest as separate runs
      const fine = []; for (let i = 0; i + 1 < q.length; i++) { const [a, b] = [q[i], q[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (h * 0.004))); for (let k = 0; k < n; k++) fine.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      const keep = fine.map(([x, y]) => !s.cut(x / w, y / h)), n = fine.length;
      const st = keep.findIndex((k, i) => k && !keep[(i + n - 1) % n]);
      const run = []; for (let i = 0; i < n && keep[(st + i) % n]; i++) run.push(fine[(st + i) % n]);
      if (s.bar) { let x = 0; for (const [px, py] of q) if (Math.abs(py - s.bar[1] * h) < h * 0.02) x = Math.max(x, px); if (!x) for (let i = 0; i + 1 < q.length; i++) if ((q[i][1] - s.bar[1] * h) * (q[i + 1][1] - s.bar[1] * h) <= 0) x = Math.max(x, q[i][0], q[i + 1][0]); lines.push([[s.bar[0] * w, s.bar[1] * h], [x, s.bar[1] * h]]); }
      q = run;
    }
    lines.push(q);
  }
  const sl = Math.tan(p.slant * Math.PI / 180);
  return lines.map(q => q.map(([x, y]) => [x + (y - h / 2) * sl, y]));
}

/** Path text (M L Q C Z, font units) -> closed polylines. */
export function flatten(d, tol) {
  const out = []; let cur = null, x = 0, y = 0;
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = m[2].trim() ? m[2].trim().split(/[\s,]+/).map(Number) : [];
    if (m[1] === 'M') { cur = [[v[0], v[1]]]; out.push(cur); }
    else if (m[1] === 'L') cur.push([v[0], v[1]]);
    else if (m[1] === 'Q' || m[1] === 'C') {
      const q = m[1] === 'Q', [ex, ey] = v.slice(-2), span = Math.hypot(v[0] - x, v[1] - y) + Math.hypot(ex - v[0], ey - v[1]) + (q ? 0 : Math.hypot(v[2] - v[0], v[3] - v[1]));
      const n = Math.max(2, Math.min(40, Math.ceil(Math.sqrt(span / tol) * 0.6)));
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        cur.push(q ? [u * u * x + 2 * u * t * v[0] + t * t * ex, u * u * y + 2 * u * t * v[1] + t * t * ey]
          : [u * u * u * x + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t * t * t * ex, u * u * u * y + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t * t * t * ey]);
      }
    }
    if (m[1] !== 'Z') [x, y] = v.slice(-2);
    else if (cur) { const a = cur[0], b = cur[cur.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) cur.push([a[0], a[1]]); [x, y] = a; }
  }
  for (const c of out) { const a = c[0], b = c[c.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) c.push([a[0], a[1]]); }
  return out.filter(c => c.length > 2);
}
const bounds = lines => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const l of lines) for (const [x, y] of l) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
const move = (lines, dx, dy, sx = 1, sy = sx) => lines.map(l => l.map(([x, y]) => [x * sx + dx, y * sy + dy]));
const capBox = font => font.cap ||= (() => { const b = bounds(flatten(font.glyphs.H || font.glyphs.O || Object.values(font.glyphs)[0], 5)); return [b[1], b[3]]; })();

/** A letter at cap height H: { lines, closed } with the baseline at y = 0. null when the font doesn't have it. */
function glyph(ch, p, font, H) {
  if (isDrawn(p)) { const l = drawnLetter(ch, p, H * p.aspect, H); return l && { lines: l, closed: false }; }
  const d = font && (font.glyphs[ch] || font.glyphs[ch.toUpperCase()] || font.glyphs[ch.normalize('NFD')[0]]);
  if (!d) return null;
  const [y0, y1] = capBox(font), k = H / (y1 - y0);
  return { lines: move(flatten(d, 0.03 / k), 0, -y0 * k, k), closed: true };
}
export const hasGlyph = (ch, p, font) => !!glyph(ch, p, font, 10);

/* ---------- distance field ---------- */
/** Distance from every grid node to the lines (negative inside closed ones). Works block by block, looking only at pieces near enough to matter. */
function distanceGrid(lines, closed, x0, y0, nx, ny, cell) {
  const S = []; for (const l of lines) for (let i = 0; i + 1 < l.length; i++) S.push(l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]);
  const n = S.length / 4, seg = Float64Array.from(S), D = new Float32Array(nx * ny).fill(1e6), B = 16, dd = new Float64Array(n);
  const d2 = (k, x, y) => {
    const ax = seg[k * 4], ay = seg[k * 4 + 1], bx = seg[k * 4 + 2] - ax, by = seg[k * 4 + 3] - ay, l = bx * bx + by * by;
    let t = l > 0 ? ((x - ax) * bx + (y - ay) * by) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const u = x - ax - t * bx, v = y - ay - t * by; return u * u + v * v;
  };
  if (!n) return D;
  const near = new Int32Array(n), rad = B * cell * 0.7072;
  for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const cx = x0 + (i0 + B / 2) * cell, cy = y0 + (j0 + B / 2) * cell; let m = Infinity;
    for (let k = 0; k < n; k++) { dd[k] = d2(k, cx, cy); if (dd[k] < m) m = dd[k]; }
    const lim = (Math.sqrt(m) + 2 * rad) ** 2; let c = 0;
    for (let k = 0; k < n; k++) if (dd[k] <= lim) near[c++] = k;
    for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) {
      const x = x0 + i * cell, y = y0 + j * cell; let q = Infinity;
      for (let k = 0; k < c; k++) { const v = d2(near[k], x, y); if (v < q) q = v; }
      D[j * nx + i] = Math.sqrt(q);
    }
  }
  if (closed) for (let j = 0; j < ny; j++) {   // inside: count the outline crossings along each row
    const y = y0 + j * cell + 1e-7, X = [];
    for (let k = 0; k < n; k++) { const ay = seg[k * 4 + 1], by = seg[k * 4 + 3]; if ((ay > y) !== (by > y)) X.push([seg[k * 4] + (y - ay) / (by - ay) * (seg[k * 4 + 2] - seg[k * 4]), by > ay ? 1 : -1]); }
    X.sort((a, b) => a[0] - b[0]);
    let w = 0, q = 0;
    for (let i = 0; i < nx; i++) { const x = x0 + i * cell; while (q < X.length && X[q][0] < x) w += X[q++][1]; if (w) D[j * nx + i] *= -1; }
  }
  return D;
}

/** Shift the field around with slow waves: wobbly fins. */
function wobbleGrid(D, nx, ny, cell, x0, y0, p, size) {
  let s = p.seed * 7919 + 13; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const w = Array.from({ length: 6 }, () => { const a = rnd() * 2 * Math.PI, f = 2 * Math.PI / size * p.waves * (0.5 + rnd() * 0.7); return [Math.cos(a) * f, Math.sin(a) * f, rnd() * 6.283]; });
  const E = new Float32Array(D.length), amp = p.wobble / 2 / cell;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, y = y0 + j * cell; let u = 0, v = 0;
    for (let k = 0; k < 6; k++) { const q = Math.sin(w[k][0] * x + w[k][1] * y + w[k][2]); if (k & 1) u += q; else v += q; }
    const fx = Math.min(nx - 1.001, Math.max(0, i + u * amp)), fy = Math.min(ny - 1.001, Math.max(0, j + v * amp)), a = fx | 0, b = fy | 0, s1 = fx - a, t = fy - b, o = b * nx + a;
    E[j * nx + i] = (D[o] * (1 - s1) + D[o + 1] * s1) * (1 - t) + (D[o + nx] * (1 - s1) + D[o + nx + 1] * s1) * t;
  }
  return E;
}

/* ---------- contours ---------- */
/** Closed contours of field > 0, inside on the left (outlines run counter-clockwise, holes clockwise). The border nodes must be negative. */
export function contours(F, nx, ny, x0, y0, cell, tol) {
  const next = new Int32Array(nx * ny * 2).fill(-1);   // edge 2n: node n to the right; 2n+1: node n upwards
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const n = j * nx + i, a = F[n], b = F[n + 1], c = F[n + nx + 1], d = F[n + nx];
    const k = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
    if (k === 0 || k === 15) continue;
    const e0 = 2 * n, e1 = 2 * (n + 1) + 1, e2 = 2 * (n + nx), e3 = 2 * n + 1;
    const mid = (k === 5 || k === 10) && a + b + c + d > 0;
    switch (k) {
      case 1: next[e0] = e3; break; case 2: next[e1] = e0; break; case 4: next[e2] = e1; break; case 8: next[e3] = e2; break;
      case 3: next[e1] = e3; break; case 6: next[e2] = e0; break; case 12: next[e3] = e1; break; case 9: next[e0] = e2; break;
      case 7: next[e2] = e3; break; case 14: next[e3] = e0; break; case 13: next[e0] = e1; break; case 11: next[e1] = e2; break;
      case 5: if (mid) { next[e0] = e1; next[e2] = e3; } else { next[e0] = e3; next[e2] = e1; } break;
      case 10: if (mid) { next[e1] = e2; next[e3] = e0; } else { next[e1] = e0; next[e3] = e2; } break;
    }
  }
  const out = [];
  for (let s = 0; s < next.length; s++) {
    if (next[s] < 0) continue;
    const pts = [];
    for (let e = s; next[e] >= 0;) {
      const n = e >> 1, up = e & 1, a = F[n], b = F[n + (up ? nx : 1)], i = n % nx, j = (n - i) / nx;
      const t = Math.min(0.98, Math.max(0.02, a / (a - b)));   // never on a node, so no two contours can touch
      pts.push([x0 + (i + (up ? 0 : t)) * cell, y0 + (j + (up ? t : 0)) * cell]);
      const f = next[e]; next[e] = -1; e = f;
    }
    const q = simplify(pts, tol);
    if (q.length > 2) { const A = area(q); if (Math.abs(A) > 1e-3) out.push({ pts: q, area: A, box: bounds([q]) }); }
  }
  return out;
}
const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
/** Drop points that lie within tol of the line through their neighbours (Douglas-Peucker on a closed line). */
function simplify(P, tol) {
  const n = P.length; if (n < 5) return P;
  let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > fd) { fd = d; far = i; } }
  // start from a true corner of the shape: the point farthest from the farthest one
  let st = far; fd = -1; for (let i = 0; i < n; i++) { const d = Math.hypot(P[i][0] - P[far][0], P[i][1] - P[far][1]); if (d > fd) { fd = d; st = i; } }
  const Q = []; for (let i = 0; i <= n; i++) Q.push(P[(st + i) % n]);
  const keep = new Uint8Array(n + 1), mid = (far - st + n) % n; keep[0] = keep[mid] = keep[n] = 1;
  const stack = [[0, mid], [mid, n]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = Q[a], dx = Q[b][0] - ax, dy = Q[b][1] - ay, l = Math.hypot(dx, dy) || 1e-9; let m = -1, md = tol;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((Q[i][0] - ax) * dy - (Q[i][1] - ay) * dx) / l; if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; stack.push([a, m], [m, b]); }
  }
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(Q[i]);
  return out;
}
function insidePoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

/* ---------- mesh ---------- */
class Mesh {
  constructor() { this.pos = []; this.idx = []; }
  /** Give a contour its vertices at height z; returns where they start. */
  ring(c, z) { const s = this.pos.length / 3; for (const [x, y] of c.pts) this.pos.push(x, y, z); return s; }
  /** Wall between two rings of the same contour; solid on the contour's left. */
  wall(lo, hi, n) { for (let i = 0; i < n; i++) { const k = (i + 1) % n; this.idx.push(lo + i, lo + k, hi + k, lo + i, hi + k, hi + i); } }
  /** Flat (or bevelled) faces between contours. outer / inner: [{ c, at }], at = first vertex. */
  fill(outer, inner, flip = false) {
    const jobs = outer.map(o => ({ o, holes: [] })).sort((a, b) => Math.abs(a.o.c.area) - Math.abs(b.o.c.area));
    for (const h of inner) {
      const [x, y] = h.c.pts[0], b = h.c.box;
      const j = jobs.find(({ o: { c } }) => c !== h.c && Math.abs(c.area) > Math.abs(h.c.area) && c.box[0] <= b[0] && c.box[1] <= b[1] && c.box[2] >= b[2] && c.box[3] >= b[3] && insidePoly(x, y, c.pts));
      if (j) j.holes.push(h);
    }
    for (const { o, holes } of jobs) {
      let V, id, H, t, seed = 1;
      let amp = 2e-6;
      // a hair of noise, for the triangulation only: it keeps points on a straight line from being skipped, which would leave cracks
      const jig = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * amp; };
      const add = r => { r.c.pts.forEach(([x, y], i) => { V.push(x + jig(), y + jig()); id.push(r.at + i); }); };
      // a full set of triangles has points + 2 x holes - 2 of them; if one went missing, try again with other noise
      for (let go = 0; go < 12; go++, amp *= 1.6) {
        V = []; id = []; H = []; add(o); for (const h of holes) { H.push(id.length); add(h); }
        t = earcut(V, H); if (t.length === 3 * (id.length + 2 * holes.length - 2)) break;
      }
      for (let i = 0; i < t.length; i += 3) {
        let [a, b, c] = [t[i], t[i + 1], t[i + 2]];
        const s = (V[b * 2] - V[a * 2]) * (V[c * 2 + 1] - V[a * 2 + 1]) - (V[c * 2] - V[a * 2]) * (V[b * 2 + 1] - V[a * 2 + 1]);
        if ((s < 0) !== flip) [b, c] = [c, b];
        this.idx.push(id[a], id[b], id[c]);
      }
    }
  }
}

/** Height of fin number k (0 = the letter itself). */
export function finHeight(p, k) {
  k = Math.max(0, k);
  const drop = p.step * k, low = Math.max(p.low, p.base);   // lowest 0: the fins run out into the base
  if (p.profile === 'flat') return p.top;
  if (p.profile === 'valley') return Math.min(p.top, low + drop);
  if (p.profile === 'wave') { const span = Math.min(p.top - low, p.step * p.period / 2); return p.top - span * (1 - Math.cos(2 * Math.PI * k / p.period)) / 2; }
  return Math.max(low, p.top - drop);
}

/** Distance inside the tile's edge (negative outside), tile centred on 0,0. */
function clipField(p, w, h) {
  const a = w / 2, b = h / 2, box = (x, y, r) => { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r; return r - Math.hypot(Math.max(u, 0), Math.max(v, 0)) - Math.min(Math.max(u, v), 0); };
  if (p.layout === 'plate') return (x, y) => box(x, y, Math.min(4, a, b) * (p.shape === 'square' ? 0.001 : 1));
  if (p.shape === 'rounded') return (x, y) => box(x, y, a * 0.24);
  if (p.shape === 'circle') return (x, y) => a - Math.hypot(x, y);
  if (p.shape === 'hexagon') return (x, y) => { x = Math.abs(x); y = Math.abs(y); return a * 0.8660254 - Math.max(y, x * 0.8660254 + y * 0.5); };
  return (x, y) => Math.min(a - Math.abs(x), b - Math.abs(y));
}
export const edgeMargin = p => Math.max(0.2, p.bevel + 0.15);   // bare base between the tile's edge and the fins

/** Every edge must be met by the same edge the other way round: the two cancel out in this sum. */
function isClosed(x) {
  let s = 0; const mix = (a, b) => { let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return h ^ (h >>> 13); };
  for (let i = 0; i < x.length; i += 3) for (let k = 0; k < 3; k++) { const a = x[i + k], b = x[i + (k + 1) % 3]; s = (s + (a < b ? mix(a, b) : -mix(b, a))) | 0; }
  return s === 0;
}
/** Fins that all but touch can cross by a hair on one grid; a slightly finer grid then settles it. */
function buildPiece(p, lines, closed, w, h, cell) {
  let m = null; for (let go = 0; go < 6; go++) { m = piece(p, lines, closed, w, h, cell * (1 - go * 0.037)); if (!m || isClosed(m.idx)) break; }
  return m;
}
/** One piece: letters' lines on a w x h tile centred on 0,0. */
function piece(p, lines, closed, w, h, cell) {
  const loose = p.shape === 'letter' && p.layout !== 'plate';
  const x0 = -w / 2 - cell * 1.5, y0 = -h / 2 - cell * 1.5, nx = Math.ceil((w + cell * 3) / cell) + 1, ny = Math.ceil((h + cell * 3) / cell) + 1;
  let D = distanceGrid(lines, closed, x0, y0, nx, ny, cell);
  if (p.wobble > 0) D = wobbleGrid(D, nx, ny, cell, x0, y0, p, Math.min(w, h));
  const n = nx * ny, C = new Float32Array(n), clip = clipField(p, w, h), m = edgeMargin(p), W = (p.weight - 1) * p.pitch;
  const reach = W + p.echoes * p.pitch + p.fin / 2 + m;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let c = clip(x0 + i * cell, y0 + j * cell); if (loose) c = Math.min(c, reach - D[k]); if (!i || !j || i === nx - 1 || j === ny - 1) c = -1; C[k] = c; }
  const F = new Float32Array(n), hw = p.fin / 2, P = p.pitch;
  for (let k = 0; k < n; k++) {
    const d = D[k]; let g = hw - Math.abs(d - Math.round(d / P) * P);
    if (p.solid) { if (d < W + hw) g = Math.min(W + hw - d, 1); }
    F[k] = Math.min(g, C[k] - m);
  }
  const tol = Math.min(0.012, cell * 0.08), get = f => contours(f, nx, ny, x0, y0, cell, tol);
  const fieldAt = ([x, y]) => { const u = Math.min(nx - 1.001, (x - x0) / cell), v = Math.min(ny - 1.001, (y - y0) / cell), i = u | 0, j = v | 0, s = u - i, t = v - j, o = j * nx + i; return (D[o] * (1 - s) + D[o + 1] * s) * (1 - t) + (D[o + nx] * (1 - s) + D[o + nx + 1] * s) * t; };
  let edge = get(C); if (!edge.some(c => c.area > 0)) return null;
  if (loose) edge = edge.filter(c => Math.abs(c.area) > 1);
  const bev = p.bevel > 0.05 ? get(C.map(v => v - p.bevel)).filter(c => Math.abs(c.area) > (loose ? 0.5 : 0)) : null;
  // specks too small to print are left out, and pin-holes filled
  const min = Math.max(0.3, p.fin * p.fin * 0.8);
  const fins = get(F); const solids = fins.filter(c => c.area > min);
  const holes = fins.filter(c => c.area < -Math.min(min, 0.3)).map(c => ({ c, in: null }));
  const bySize = solids.map(c => { let k = 0; const ks = c.pts.map(q => Math.round((fieldAt(q) - W) / P)); ks.sort((a, b) => a - b); k = ks[ks.length >> 1]; if (p.solid && fieldAt(c.pts[0]) < W + hw * 1.5) k = 0; return { c, k: Math.max(0, k), z: finHeight(p, k), holes: [] }; }).sort((a, b) => a.c.area - b.c.area);
  for (const q of holes) { const [x, y] = q.c.pts[0]; q.in = bySize.find(s => s.c.area > -q.c.area && insidePoly(x, y, s.c.pts)); if (q.in) q.in.holes.push(q.c); }

  const M = new Mesh(), e0 = edge.map(c => ({ c, at: M.ring(c, 0) })), ze = bev ? p.base - p.bevel : p.base, e1 = edge.map(c => ({ c, at: M.ring(c, ze) }));
  const split = L => [L.filter(r => r.c.area > 0), L.filter(r => r.c.area < 0)];
  { const [o, i] = split(e0); M.fill(o, i, true); }
  e0.forEach((r, i) => M.wall(r.at, e1[i].at, r.c.pts.length));
  let rim = e1;
  if (bev) { rim = bev.map(c => ({ c, at: M.ring(c, p.base) })); const [o, i] = split(e1), [bo, bi] = split(rim); M.fill([...o, ...bi], [...i, ...bo]); }
  const [ro, ri] = split(rim), floorOut = [...ro], floorIn = [...ri];
  let peak = 0, low = Infinity; const levels = new Set();
  for (const f of bySize) {
    if (f.z < p.base + 0.15) continue;   // level with the base: nothing to build
    const lo = { c: f.c, at: M.ring(f.c, p.base) }, hi = { c: f.c, at: M.ring(f.c, f.z) };
    M.wall(lo.at, hi.at, f.c.pts.length); floorIn.push(lo);
    const caps = f.holes.map(c => { const a = { c, at: M.ring(c, p.base) }, b = { c, at: M.ring(c, f.z) }; M.wall(a.at, b.at, c.pts.length); floorOut.push(a); return b; });
    M.fill([hi], caps);
    peak = Math.max(peak, f.z); low = Math.min(low, f.z); levels.add(f.k);
  }
  M.fill(floorOut, floorIn);
  return { pos: new Float32Array(M.pos), idx: new Uint32Array(M.idx), w, h, fins: bySize.length, levels: levels.size, peak: Math.max(peak, p.base) };
}

/** Grid size: fine for the file, coarse while you look. */
export function cellFor(p, fine, w = p.tile, h = p.tile) {
  const c = Math.min(p.fin, p.pitch - p.fin) / (fine ? 7 : 3.2), size = fine ? 7e6 : 9e5;
  return Math.max(Math.min(c, fine ? 0.16 : 0.3), Math.sqrt(w * h / size));
}

/** One letter tile, centred on 0,0. */
export function buildTile(ch, p, font, fine) {
  const inner = p.tile - 2 * edgeMargin(p) - p.fin;                              // the letter's lines reach the outermost fin
  const fit = p.shape === 'circle' || p.shape === 'hexagon' ? 0.66 : 1;
  const T = p.shape === 'letter' ? 2 * (p.echoes + p.weight - 1) * p.pitch : 0;   // room for the echoes round the letter
  const S = Math.max(5, (inner - T) * p.size * fit);
  if (ch === ' ') return buildPiece(p, [[[-p.tile, -p.tile * 5], [-p.tile, p.tile * 5]]], false, p.tile, p.tile, cellFor(p, fine));
  const g = glyph(ch, p, font, S); if (!g) return null;
  let L = g.lines, b = bounds(L), dx = 0, dy = 0, sx = 1, sy = 1;
  if (g.closed) {
    const bw = b[2] - b[0], bh = b[3] - b[1];
    if (p.stretch) { sx = S / bw; sy = S / bh; if (/[^\p{L}\p{N}]/u.test(ch)) sx = sy = Math.min(1, S / bw); }
    else sx = sy = Math.min(1, S / bw, S / bh);                                   // tall or wide letters shrink to fit
    L = move(L, 0, 0, sx, sy); b = bounds(L);
    dx = -(b[0] + b[2]) / 2; dy = Math.min(-S / 2, S / 2 - b[3]); if (b[1] + dy < -S / 2 && b[3] - b[1] <= S + 1e-6) dy = -S / 2 - b[1];
  } else {
    const wide = S * p.aspect + Math.abs(Math.tan(p.slant * Math.PI / 180)) * S, k = Math.min(1, S / wide);
    L = move(L, 0, 0, k); dx = -S * p.aspect * k / 2; dy = -S * k / 2;
  }
  L = move(L, dx + p.shiftX * p.tile, dy + p.shiftY * p.tile);
  return buildPiece(p, L, g.closed, p.tile, p.tile, cellFor(p, fine));
}

/** All the text on one plate: the letters share one field, so the fins run on from letter to letter. */
export function buildPlate(p, font, fine) {
  const inner = p.tile - 2 * edgeMargin(p) - p.fin, S = inner * p.size, rows = p.text.split('\n'), all = [];
  let W = 0, closed = false; const missing = new Set();
  const laid = rows.map(row => {
    let x = 0; const L = []; let first = true;
    for (const ch of row) {
      if (ch === ' ') { x += S * 0.4; continue; }
      const g = glyph(ch, p, font, S); if (!g) { missing.add(ch); continue; }
      closed = g.closed; const b = bounds(g.lines); if (!first) x += p.spacing; first = false;
      L.push(...move(g.lines, x - b[0], 0)); x += b[2] - b[0];
    }
    W = Math.max(W, x); return { L, x };
  }).filter(r => r.L.length);
  if (!laid.length) return { missing: [...missing], piece: null };
  const line = S + p.spacing, H = S + line * (laid.length - 1), extra = p.tile - S;
  laid.forEach((r, i) => all.push(...move(r.L, -r.x / 2, H / 2 - S - i * line)));
  const w = W + extra + Math.abs(p.shiftX) * 2 * p.tile, h = H + extra + Math.abs(p.shiftY) * 2 * p.tile;
  return { missing: [...missing], piece: buildPiece(p, move(all, p.shiftX * p.tile, p.shiftY * p.tile), closed, w, h, cellFor(p, fine, w, h)) };
}

/** Where the tiles go: [{ ch, x, y }], centred. Lines longer than perRow wrap. */
export function layoutTiles(p) {
  const rows = []; for (const line of p.text.split('\n')) { const c = [...line]; if (!c.length) continue; for (let i = 0; i < c.length; i += p.perRow) rows.push(c.slice(i, i + p.perRow)); }
  const s = p.tile + p.gap, out = [], n = Math.max(0, ...rows.map(r => r.length));
  rows.forEach((r, j) => r.forEach((ch, i) => { if (ch !== ' ') out.push({ ch, x: (i - (n - 1) / 2) * s, y: ((rows.length - 1) / 2 - j) * s }); }));
  return { tiles: out, w: Math.max(0, n * s - p.gap), h: Math.max(0, rows.length * s - p.gap) };
}

export function join(parts) {
  let v = 0, t = 0; for (const { piece } of parts) { v += piece.pos.length; t += piece.idx.length; }
  const pos = new Float32Array(v), idx = new Uint32Array(t); v = t = 0;
  for (const { piece: q, x, y } of parts) {
    for (let i = 0; i < q.idx.length; i++) idx[t + i] = q.idx[i] + v / 3; t += q.idx.length;
    for (let i = 0; i < q.pos.length; i += 3) { pos[v + i] = q.pos[i] + x; pos[v + i + 1] = q.pos[i + 1] + y; pos[v + i + 2] = q.pos[i + 2]; } v += q.pos.length;
  }
  return { pos, idx };
}
export function volume({ pos: q, idx: x }) {
  let v = 0; for (let f = 0; f < x.length; f += 3) { const A = x[f] * 3, B = x[f + 1] * 3, C = x[f + 2] * 3; v += q[A] * (q[B + 1] * q[C + 2] - q[B + 2] * q[C + 1]) - q[A + 1] * (q[B] * q[C + 2] - q[B + 2] * q[C]) + q[A + 2] * (q[B] * q[C + 1] - q[B + 1] * q[C]); }
  return v / 6;
}
export function toSTL({ pos, idx }, name = 'letters') {
  const T = idx.length / 3, buf = new ArrayBuffer(84 + T * 50), dv = new DataView(buf), head = `alphabet-generator ${name}`.slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
  dv.setUint32(80, T, true); let o = 84;
  for (let f = 0; f < T; f++) {
    const [a, b, c] = [idx[f * 3] * 3, idx[f * 3 + 1] * 3, idx[f * 3 + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    for (const v of [nx / l, ny / l, nz / l]) { dv.setFloat32(o, v, true); o += 4; }
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { dv.setFloat32(o, pos[v + k], true); o += 4; }
    o += 2;
  }
  return buf;
}

/** Plain (uncompressed) ZIP. files: [{ name, data: ArrayBuffer }] */
export function zip(files) {
  const T = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[i] = c; }
  const crc = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const parts = [], dir = []; let at = 0;
  for (const f of files) {
    const u = new Uint8Array(f.data), n = new TextEncoder().encode(f.name), sum = crc(u);
    const rec = (sig, extra) => { const b = new Uint8Array(extra + n.length), d = new DataView(b.buffer); d.setUint32(0, sig, true); return [b, d]; };
    const common = (d, o) => { d.setUint16(o, 20, true); d.setUint16(o + 2, 0x800, true); d.setUint16(o + 8, 0x5c21, true); d.setUint32(o + 10, sum, true); d.setUint32(o + 14, u.length, true); d.setUint32(o + 18, u.length, true); d.setUint16(o + 22, n.length, true); };
    const [l, ld] = rec(0x04034b50, 30); common(ld, 4); l.set(n, 30);
    const [c, cd] = rec(0x02014b50, 46); cd.setUint16(4, 20, true); common(cd, 6); cd.setUint32(42, at, true); c.set(n, 46);
    parts.push(l, u); dir.push(c); at += l.length + u.length;
  }
  const size = dir.reduce((s, c) => s + c.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}

/** A new design; keeps the text, layout and print settings. */
export function randomParams(q, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)], R = (a, b, s = 0.01) => +(a + Math.round(rnd() * (b - a) / s) * s).toFixed(3), p = { ...q };
  p.font = rnd() < 0.55 ? pick(Object.keys(DRAWN)) : pick(Object.keys(OUTLINE));
  if (isDrawn(p)) { const { name, ...st } = DRAWN[p.font]; Object.assign(p, st); if (rnd() < 0.6) Object.assign(p, { bowl: R(0, 1), corner: rnd() < 0.5 ? 0 : R(0, 0.6), waist: R(0.3, 0.7), aspect: R(0.6, 1), slant: rnd() < 0.8 ? 0 : R(-15, 18, 1) }); }
  p.weight = isDrawn(p) ? pick([1, 1, 1, 2, 2, 3]) : 1; p.solid = rnd() < 0.25 ? 1 : 0; p.size = pick([1, 1, 1, 0.8, 0.65]); p.shiftX = p.shiftY = 0;
  p.pitch = R(2, 4, 0.05); p.fin = R(0.8, Math.min(1.8, p.pitch - 0.9), 0.1); p.wobble = rnd() < 0.25 ? R(0.4, 1.6, 0.1) : 0; p.waves = pick([2, 3, 4]); p.seed = 1 + Math.floor(rnd() * 999);
  p.profile = pick(['peak', 'peak', 'peak', 'valley', 'wave']); p.top = R(10, 24, 1); p.step = R(0.8, 2.6, 0.2); p.low = pick([0, 0, 4]); p.period = pick([4, 6, 8]);
  if (p.layout === 'tiles') p.shape = pick(['square', 'square', 'rounded', 'circle', 'hexagon', 'letter']);
  return clean(p);
}
