// Every letter of every font must come out as a closed mesh that is the right size, with faces pointing outwards.
import fs from 'node:fs';
import { DEFAULTS, DRAWN, OUTLINE, TILE_SHAPES, clean, buildTile, buildPlate, layoutTiles, volume, randomParams, zip, toSTL, finHeight } from '../web/alphabet.js';
const web = new URL('../web/', import.meta.url);
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('FAIL', msg); } };
const font = id => id in DRAWN ? null : JSON.parse(fs.readFileSync(new URL(`fonts/${id}.json`, web)));
const style = id => { if (!(id in DRAWN)) return { font: id }; const { name, ...s } = DRAWN[id]; return { font: id, ...s }; };
export function check(m, msg, p) {
  if (!m) return ok(false, msg + ': nothing built');
  const E = new Map(), V = m.pos.length / 3; let dup = 0;
  for (let f = 0; f < m.idx.length; f += 3) for (let k = 0; k < 3; k++) { const e = m.idx[f + k] * V + m.idx[f + (k + 1) % 3]; if (E.has(e)) dup++; E.set(e, 1); }
  let open = 0; for (const e of E.keys()) if (!E.has((e % V) * V + Math.floor(e / V))) open++;
  ok(!open && !dup, `${msg}: ${open} open and ${dup} doubled edges`);
  let nan = 0, hi = 0, lo = 1e9; for (let i = 0; i < m.pos.length; i++) { if (!Number.isFinite(m.pos[i])) nan++; if (i % 3 === 2) { hi = Math.max(hi, m.pos[i]); lo = Math.min(lo, m.pos[i]); } }
  const v = volume(m), box = m.w * m.h * p.top;
  ok(!nan && lo === 0 && hi <= p.top + 1e-3 && v > 0 && v < box, `${msg}: size off (z ${lo}-${hi}, volume ${v.toFixed(0)} of ${box.toFixed(0)})`);
}
const ALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ0123456789&?!.,:-+=/#%()\'"*♥';
for (const id of Object.keys(DRAWN)) for (const ch of ALL) { const p = clean({ ...DEFAULTS, ...style(id) }); check(buildTile(ch, p, null, false), `${id} ${ch}`, p); }
for (const id of Object.keys(OUTLINE)) { const f = font(id), p = clean({ ...DEFAULTS, font: id }); for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅabgkmqøå0123456789&?!') { if (!f.glyphs[ch] && !f.glyphs[ch.toUpperCase()]) { console.log('  no', ch, 'in', id); continue; } check(buildTile(ch, p, f, false), `${id} ${ch}`, p); } }
for (const shape of TILE_SHAPES) for (const id of ['geo', 'lobster']) for (const ch of 'AS8Å') { const p = clean({ ...DEFAULTS, ...style(id), shape, weight: 2, solid: 1 }); check(buildTile(ch, p, font(id), true), `${shape} ${id} ${ch}`, p); }
let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
for (let i = 0; i < 400; i++) { const p = randomParams(DEFAULTS, rnd); check(buildTile('ABERQS&5'[i % 8], p, font(p.font), i % 4 === 0), `random ${i} ${JSON.stringify(p)}`, p); }
for (const id of ['geo', 'pacifico']) { const p = clean({ ...DEFAULTS, ...style(id), layout: 'plate', text: 'Hej Bo\nÆØÅ' }); check(buildPlate(p, font(id), false).piece, 'plate ' + id, p); }
// 20, 18, 16 ... down to the 2 mm base; with lowest 4 they stop at 4, as in the original
const d = clean({}); ok([0, 1, 2, 8, 9].map(k => finHeight(d, k)).join() === '20,18,16,4,2', 'fin heights'); ok(finHeight(clean({ low: 4 }), 12) === 4, 'lowest fin');
for (const profile of ['peak', 'valley', 'wave', 'flat']) for (const low of [0, 4]) for (const ch of 'LAO8') { const p = clean({ ...DEFAULTS, profile, low, step: 3 }); check(buildTile(ch, p, null, false), `${profile} low ${low} ${ch}`, p); }
ok(layoutTiles(clean({ text: 'AB C\nD' })).tiles.length === 4, 'layout');
const z = zip([{ name: 'a.stl', data: toSTL(buildTile('A', d, null, false)) }]); ok(z.size > 1000, 'zip');
// one version number everywhere
const ver = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version, html = fs.existsSync(new URL('index.html', web)) ? fs.readFileSync(new URL('index.html', web), 'utf8') : '';
if (html) { ok(html.includes(`APP_VERSION = '${ver}'`), 'version in index.html'); ok([...html.matchAll(/\?v=([\d.]+)/g)].every(m => m[1] === ver), '?v= in index.html'); }
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
