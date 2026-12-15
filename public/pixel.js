// 라이보스 도트 장면: 성운, 구름바다, 회전하는 행성, 궤도를 도는 세계들, 클릭/환생 이펙트.
// 그림만 담당한다. 게임 상태는 읽기만 하고 바꾸지 않는다.
(() => {
'use strict';
const BAY = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => v / 16 - 0.47);
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const NIGHT = hx('#1a1140'), CREAM = hx('#fff4e2');
const ramp = h => { const b = hx(h); return [mix(NIGHT, b, .1), mix(NIGHT, b, .34), mix(NIGHT, b, .66), b, mix(b, CREAM, .34), mix(b, CREAM, .66), CREAM]; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 차원이 바뀔 때마다 행성과 하늘의 색이 달라진다: [대륙, 바다, 고리, 하늘 8단계]
const THEMES = [
  ['#b07cf0', '#5a55d6', '#ffce7a', ['#0d0828', '#1a0f45', '#2b1763', '#452180', '#6a2f98', '#9a45a6', '#d06aae', '#f7a5b8']],
  ['#67d6c4', '#3a6fd0', '#f79ad6', ['#07102b', '#0c1c48', '#133066', '#1d4b82', '#2c6f99', '#4a98a9', '#80c4b4', '#c6e8c4']],
  ['#ff9ac0', '#8a4fd0', '#8ff0e0', ['#160724', '#2b0d40', '#47155a', '#6b1f6f', '#96307d', '#c44d86', '#ea7c90', '#ffbaa4']],
  ['#ffc678', '#d0567c', '#a6b4ff', ['#140a2a', '#281446', '#42205e', '#642d70', '#8e3f78', '#bb5a78', '#e48674', '#ffc488']],
  ['#8fb0ff', '#4b46b8', '#ffc6ec', ['#080a2c', '#10154a', '#1c2468', '#2d3a88', '#4757a6', '#6d7cc2', '#9ea4dc', '#d8cdf0']],
].map(t => ({ A: ramp(t[0]), B: ramp(t[1]), G: ramp(t[2]), sky: t[3].map(hx) }));

// 가로로 이어지는 값 노이즈
function noise(seed, px) {
  const g = new Float32Array(px * 64); let s = seed * 7919 + 13;
  for (let i = 0; i < g.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; g[i] = (s >> 8 & 0xffff) / 65535; }
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = ((xi % px) + px) % px, b = (a + 1) % px, r = (yi & 63) * px, q = ((yi + 1) & 63) * px;
    const t = g[r + a] + (g[r + b] - g[r + a]) * fx, u = g[q + a] + (g[q + b] - g[q + a]) * fx;
    return t + (u - t) * fy;
  };
}
function fbm(seed, px, oct) {
  const n = []; for (let i = 0; i < oct; i++) n.push(noise(seed + i, px << i));
  return (x, y) => { let v = 0, a = .5, f = 1; for (const k of n) { v += k(x * f, y * f) * a; a *= .5; f *= 2; } return v / (1 - Math.pow(.5, oct)); };
}
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

const cv = document.createElement('canvas'); cv.id = 'px-scene'; document.body.prepend(cv);
const g = cv.getContext('2d');
let W, H, S, theme = THEMES[0], themeId = -1, CX = 0, CY = 0, R = 0, sky, clouds = [], stars = [], planet, rings = [], glow;
const sheet = new Image(); sheet.src = 'pixel/icons.png';

const btn = document.getElementById('raibos-button');
const state = () => { try { return gameState; } catch { return null; } };

function buildSky() {
  sky = mk(W, H); const c = sky.getContext('2d'), im = c.createImageData(W, H), d = im.data, P = theme.sky;
  const n1 = fbm(11, 8, 5), n2 = fbm(31, 8, 5), k = 1 / 120;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const warp = n2(x * k * 1.1, y * k * 1.1) - .5, n = n1(x * k + warp * 1.7, y * k * 1.5 + warp);
    const base = Math.pow(y / H, 1.9) * 5.1;                                  // 아래로 갈수록 밝아지는 새벽빛
    const band = Math.exp(-Math.pow((y - H * .40 + (x - W * .4) * .34) / (H * .24), 2)); // 비스듬한 은하수
    let v = .3 + base + band * Math.max(0, n - .34) * 8.2 + Math.max(0, n - .55) * 4 - Math.max(0, .42 - n) * 2.2;
    const i = clamp(Math.floor(v + BAY[(y & 3) * 4 + (x & 3)] * .8 + .5), 0, 7), p = P[i], o = (y * W + x) * 4;
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  // 별: 작은 별은 배경에 굽고, 큰 별만 반짝인다
  let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < W * H / 520; i++) { c.fillStyle = css(mix(P[5], CREAM, r())); c.globalAlpha = .35 + r() * .6; c.fillRect(r() * W | 0, r() * H * .8 | 0, 1, 1); }
  c.globalAlpha = 1; stars = [];
  for (let i = 0; i < W * H / 5200; i++) stars.push({ x: r() * W | 0, y: r() * H * .72 | 0, p: r() * 6.28, s: .5 + r() * 1.4, n: r() < .25 ? 3 : r() < .5 ? 2 : 1 });
}

// 몽글몽글한 구름: 공 여러 개를 겹쳐 가장 앞의 공을 기준으로 명암을 준다
function buildClouds() {
  clouds = []; const P = theme.sky;
  [[.20, 15, 3, 1.6, P[5], P[6]], [.135, 20, 7, 3.4, P[6], P[7]], [.07, 26, 12, 6.5, P[7], mix(P[7], CREAM, .55)]].forEach(([hgt, rad, seed, sp, lo, hi], li) => {
    const w = Math.max(320, Math.ceil(W * 1.3)), top = Math.round(H * hgt), h = top + rad * 2, c = mk(w, h), q = c.getContext('2d'), im = q.createImageData(w, h), d = im.data;
    const col = [mix(lo, P[3], .5), mix(lo, P[4], .2), lo, mix(lo, hi, .5), hi, mix(hi, CREAM, .5)];
    let s = seed * 991; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, balls = [], wave = noise(seed, 8);
    for (let x = 0; x < w; x += rad * .5) {
      const top0 = rad + (1 - wave(x / w * 8, 1.5)) * rad * 1.5;
      for (let k = 0; k < 3; k++) balls.push([x + (r() - .5) * rad, top0 + k * rad * .62 + (r() - .5) * rad * .5, rad * (.55 + r() * .6), k + r() * .5]);
    }
    const z = new Float32Array(w * h).fill(-1);
    for (const [bx, by, br, bz] of balls) for (let y = Math.max(0, by - br | 0); y < Math.min(h, by + br); y++) for (let xx = Math.floor(bx - br); xx < bx + br; xx++) {
      const dx = (xx - bx) / br, dy = (y - by) / br, m = dx * dx + dy * dy; if (m > 1) continue;
      const x = ((xx % w) + w) % w, o = y * w + x, zz = bz + Math.sqrt(1 - m) * .9; if (zz < z[o]) continue; z[o] = zz;
      const v = 2.5 - dx * 1.5 - dy * 2.1 - (y / h) * 1.6, i = clamp(Math.floor(v + BAY[(y & 3) * 4 + (x & 3)] * .85 + .5), 0, 5), p = col[i];
      d[o * 4] = p[0]; d[o * 4 + 1] = p[1]; d[o * 4 + 2] = p[2]; d[o * 4 + 3] = 255;
    }
    for (let x = 0; x < w; x++) { let on = false; for (let y = 0; y < h; y++) { const o = y * w + x; if (z[o] >= 0) on = true; else if (on || y > rad * 2.6) { const p = col[y / h > .7 ? 0 : 1]; d[o * 4] = p[0]; d[o * 4 + 1] = p[1]; d[o * 4 + 2] = p[2]; d[o * 4 + 3] = 255; } } }
    q.putImageData(im, 0, 0); clouds.push({ c, w, h, sp, y: H - top, li });
  });
}

const TW = 256, TH = 128; let tex;
function buildPlanet() {
  if (!tex) {
    tex = new Float32Array(TW * TH * 2); const a = fbm(5, 8, 5), b = fbm(21, 8, 4);
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const u = x / TW * 8, v = y / TH * 4.4, w = b(u, v) - .5;
      tex[(y * TW + x) * 2] = a(u + w * 1.1, v + w * 1.6); tex[(y * TW + x) * 2 + 1] = b(u * 2 + w, v * 3.2 + 9);
    }
  }
  const N = R * 2 + 1, px = [], tilt = -.38, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (x - R) / (R + .3), dy = (y - R) / (R + .3), m = dx * dx + dy * dy; if (m > 1) continue;
    const z = Math.sqrt(1 - m), rx = dx * ct + dy * st, ry = -dx * st + dy * ct;
    px.push(y * N + x, Math.atan2(rx, z) / 6.2832 * TW + TW, clamp(Math.asin(clamp(ry, -1, 1)) / 3.1416 + .5, 0, .999) * TH | 0,
      Math.max(0, -.5 * dx - .58 * dy + .64 * z), (dx * .62 + dy * .74 > .62 && m > .76) ? 1 : (m > .9 && dx + dy < -.2) ? 2 : 0, BAY[(y & 3) * 4 + (x & 3)]);
  }
  const c = mk(N, N), q = c.getContext('2d');
  planet = { N, c, q, im: q.createImageData(N, N), px: new Float32Array(px) };
  // 대기광
  const G = Math.round(R * 2.1), gc = mk(G * 2, G * 2), gq = gc.getContext('2d'), gi = gq.createImageData(G * 2, G * 2), A = theme.A;
  for (let y = 0; y < G * 2; y++) for (let x = 0; x < G * 2; x++) {
    const m = Math.hypot(x - G, y - G); if (m > G || m < R - 2) continue;
    const a = Math.floor(Math.pow(1 - (m - R) / (G - R), 2.1) * 6 + BAY[(y & 3) * 4 + (x & 3)] * .95 + .35) / 6 * .62; if (a <= 0) continue;
    const p = m < R * 1.16 ? A[5] : A[4], o = (y * G * 2 + x) * 4; gi.data[o] = p[0]; gi.data[o + 1] = p[1]; gi.data[o + 2] = p[2]; gi.data[o + 3] = a * 255;
  }
  gq.putImageData(gi, 0, 0); glow = { c: gc, G };
  // 고리: 뒤/앞 두 장
  const a = R * 1.72, b = a * .25, t = -.24, w = Math.ceil(a + 4); rings = [];
  for (const part of [-1, 1]) {
    const rc = mk(w * 2, w * 2), rq = rc.getContext('2d'), ri = rq.createImageData(w * 2, w * 2), cs = Math.cos(t), sn = Math.sin(t);
    for (let y = 0; y < w * 2; y++) for (let x = 0; x < w * 2; x++) {
      const dx = x - w, dy = y - w, u = dx * cs + dy * sn, v = -dx * sn + dy * cs; if (v * part < 0) continue;
      const e = Math.hypot(u / a, v / b); if (e < .76 || e > 1) continue;
      const band = (e - .76) / .24, gap = band > .56 && band < .66; if (gap) continue;
      const tone = 2.9 + Math.sin(band * 19) * .9 - u / a * 1.5 + (part > 0 ? .5 : -.9), th = BAY[(y & 3) * 4 + (x & 3)];
      if (band < .16 && th > band * 5 - .42) continue;
      const p = (band > .66 ? theme.G : theme.A)[clamp(Math.floor(tone + th + .5), 1, 6)], o = (y * w * 2 + x) * 4;
      ri.data[o] = p[0]; ri.data[o + 1] = p[1]; ri.data[o + 2] = p[2]; ri.data[o + 3] = band < .66 ? 215 : 255;
    }
    rq.putImageData(ri, 0, 0); rings.push({ c: rc, w });
  }
  rings.a = a; rings.b = b; rings.t = t;
}
function paintPlanet(t, hot) {
  const { px, im, q } = planet, d = im.data, A = theme.A, B = theme.B, G = theme.G, rot = t * 5, cr = t * 8.5;
  for (let i = 0; i < px.length; i += 6) {
    const o = px[i] * 4, u = px[i + 1], v = px[i + 2], l = px[i + 3], f = px[i + 4], b = px[i + 5];
    const h = tex[(v * TW + ((u + rot) % TW | 0)) * 2], cl = tex[(v * TW + ((u + cr) % TW | 0)) * 2 + 1];
    let P, k = l * 4.7 + .2 + hot;
    if (cl > .6) { P = G; k = k * .72 + 1.9; } else if (h > .52) { P = A; k += (h - .58) * 7; } else { P = B; k += (h - .46) * 5 - .5; if (h > .49) k += 1.1; }
    if (f === 1) { if (b > .05) { P = G; k = 2.5; } else k += .6; } else if (f === 2) k += .9;
    const p = P[clamp(Math.floor(k + b * .85 + .5), 0, 6)];
    d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = 255;
  }
  q.putImageData(im, 0, 0);
}

function layout(force) {
  const dpr = devicePixelRatio || 1, want = innerWidth <= 820 ? 1.34 : innerWidth > 2200 ? 3 : 2, s = Math.max(1, Math.round(want * dpr)) / dpr;
  const w = Math.ceil(innerWidth / s), h = Math.ceil(innerHeight / s), gs = state(), id = (((gs && gs.multiverse) || 1) - 1) % THEMES.length;
  const size = w !== W || h !== H || s !== S, th = id !== themeId;
  if (size) { W = cv.width = w; H = cv.height = h; S = s; cv.style.width = w * s + 'px'; cv.style.height = h * s + 'px'; }
  if (th) { theme = THEMES[id]; themeId = id; }
  if (size || th || force) { buildSky(); buildClouds(); }
  const b = btn.getBoundingClientRect(), r = Math.max(12, Math.round(b.width / 2 / S));
  CX = Math.round((b.left + b.width / 2) / S); CY = Math.round((b.top + b.height / 2) / S);
  if (r !== R || th || force) { R = r; buildPlanet(); }
}

// ---- 궤도의 세계들: 가장 값진 자동 생산 시설이 행성 주위를 돈다
let worlds = [], relics = 0, worldsBooted = false;
function scan(animateNew = false) {
  const gs = state(); if (!gs) return;
  try {
    const own = idleUpgrades.map((u, i) => [i, gs.upgradeLevels[u.id] || 0]).filter(v => v[1] > 0).slice(-(W < 420 ? 3 : 5));
    const key = own.map(v => v[0]).join();
    if (key !== worlds.key) {
      const prev = new Map(worlds.map(w => [w.idx, w]));
      const total = Math.max(1, own.length);
      worlds = own.map((v, i) => {
        const idx = v[0], old = prev.get(idx), targetA = i * 6.283 / total;
        if (old) return { ...old, targetA };
        const isNew = worldsBooted || animateNew;
        return { idx, x: 10 + idx % 10, y: getIconRow(idx), spawn: isNew ? 0 : 1, fresh: isNew, ang: targetA, targetA };
      });
      worlds.key = key;
    }
    worldsBooted = true;
    relics = Math.min(14, clickUpgrades.filter(u => gs.upgradeLevels[u.id] > 0).length);
  } catch { /* 데이터가 아직 준비되지 않음 */ }
}

// ---- 입자와 이펙트
let parts = [], waves = [], comets = [], live = [], squash = 0, hot = 0, flash = 0, shake = 0, combo = 0, lastClick = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
function burst(x, y, n, sp, cols, life = .8) { for (let i = 0; i < n && parts.length < 420; i++) { const a = rnd(0, 6.283), v = rnd(.25, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: life * rnd(.5, 1.1), c: cols[Math.random() * cols.length | 0], k: Math.random() < .25 ? 2 : 1 }); } }
function cross(x, y, n, c) { x |= 0; y |= 0; g.fillStyle = c; if (n < 1) return g.fillRect(x, y, 1, 1); g.globalAlpha *= .75; g.fillRect(x - n, y, n * 2 + 1, 1); g.fillRect(x, y - n, 1, n * 2 + 1); g.globalAlpha = 1; g.fillStyle = '#fffaf0'; g.fillRect(x, y, 1, 1); }
function circle(x, y, r, c) { g.fillStyle = c; let a = Math.round(r), b = 0, e = 1 - a; x |= 0; y |= 0; while (a >= b) { for (const [p, q] of [[a, b], [b, a]]) { g.fillRect(x + p, y + q, 1, 1); g.fillRect(x - p, y + q, 1, 1); g.fillRect(x + p, y - q, 1, 1); g.fillRect(x - p, y - q, 1, 1); } b++; if (e < 0) e += 2 * b + 1; else { a--; e += 2 * (b - a) + 1; } } }

// pixelfx (MIT). file:// 로 열면 모듈을 못 읽으므로 없이도 돌아가게 한다
let fxlib = null; const fxmod = {};
import('./pixelfx/core/index.js').then(async m => {
  for (const [k, p] of [['mana', 'arcane/mana-burst'], ['stars', 'arcane/star-fall'], ['nova', 'explosions/firework-burst']]) fxmod[k] = await import(`./pixelfx/fx/${p}.js`);
  fxlib = m;
}).catch(() => {});
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const palFrom = color => (/^#[0-9a-f]{6}$/i.test(color || '') ? ramp(color) : theme.G);
function play(name, x, y, w, h, oy, pal) {
  if (!fxlib || live.length > 5) return;
  const frame = fxlib.createFrame(w, h, -w / 2, oy), c = mk(w, h), q = c.getContext('2d');
  live.push({ fx: fxlib.createFx(fxmod[name], { x: 0, y: 0, seed: Math.random() * 1e6 | 0, palette: pal.map(hex) }), frame, c, q, im: q.createImageData(w, h), x: x - w / 2, y: y + oy });
}

window.PixelScene = {
  click(cx, cy, gold) {
    const x = cx / S, y = cy / S, now = performance.now(); combo = now - lastClick < 450 ? combo + 1 : 1; lastClick = now;
    squash = 1; hot = Math.min(1.1, hot + .35);
    burst(x, y, gold ? 22 : 9, 95, gold ? ['#fff4e2', '#ffce7a', '#ffe7b0'] : [css(theme.G[4]), css(theme.A[5]), '#fff4e2']);
    if (waves.length < 6) waves.push({ r: R + 1, t: 0, c: css(gold ? theme.G[4] : theme.A[5]) });
    if (gold || combo % 30 === 0) play('mana', CX, CY, 208, 208, -104, theme.A);
  },
  buy(el) {
    if (!el) return;
    const b = el.getBoundingClientRect(), i = el.querySelector('.pxi');
    if (i) { i.classList.remove('pop'); void i.offsetWidth; i.classList.add('pop'); }
    const isIdle = el.id && el.id.startsWith('upg-i');
    if (isIdle) scan(true);
    if (b.width) comets.push({ x: b.left / S, y: (b.top + b.height / 2) / S, t: 0, idle: isIdle });
  },
  skill() { play('mana', CX, CY, 240, 240, -120, theme.G); waves.push({ r: R, t: 0, c: '#fff4e2', big: 1 }); },
  regionConquered(color) {
    const P = palFrom(color);
    flash = Math.max(flash, .32); shake = Math.max(shake, .32);
    burst(CX, CY, 46, 175, [css(P[4]), css(P[5]), '#fff4e2', css(theme.G[4])], 1.0);
    waves.push({ r: R, t: 0, c: css(P[5]), big: 0 });
    waves.push({ r: R * .75, t: -.08, c: '#fff4e2', big: 0 });
    play('mana', CX, CY, 220, 220, -110, P);
  },
  planetConquered(color) {
    const P = palFrom(color);
    flash = .88; shake = .85;
    burst(CX, CY, 140, 240, ['#fff4e2', css(P[4]), css(P[5]), css(theme.G[4])], 1.5);
    for (let i = 0; i < 3; i++) waves.push({ r: R, t: -i * .14, c: css((i % 2 ? P : theme.G)[5]), big: 1 });
    play('nova', CX, CY + 95, 300, 300, -230, P);
    setTimeout(() => play('stars', CX, CY + R, 260, 220, -190, theme.G), 320);
  },
  rebirth() { flash = 1; shake = 1; burst(CX, CY, 180, 260, ['#fff4e2', css(theme.G[4]), css(theme.A[4]), css(theme.A[5])], 1.7); for (let i = 0; i < 4; i++) waves.push({ r: R, t: -i * .16, c: css(theme.G[4 + i % 2]), big: 1 }); play('nova', CX, CY + 110, 300, 300, -240, theme.G); setTimeout(() => play('stars', CX, CY + R, 260, 220, -190, theme.A), 500); },
  rescan: scan, _peek: () => ({ W, H, S, R, CX, CY, worlds, fx: !!fxlib, parts: parts.length }),
};

// ---- 그리기
let last = 0, acc = 0, T = 0, tick = 0, slow = 0, nextStar = 4, shoot = null;
function draw(dt) {
  T += dt; tick++; if (tick % 15 === 1) { layout(); scan(); }
  squash = Math.max(0, squash - dt * 6); hot = Math.max(0, hot - dt * 2.6); flash = Math.max(0, flash - dt * 1.1); shake = Math.max(0, shake - dt * 1.3);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(sky, 0, 0);
  for (const s of stars) { const v = Math.sin(T * s.s + s.p); if (v < -.3) continue; g.globalAlpha = v < .2 ? .5 : 1; cross(s.x, s.y, v > .55 ? s.n : v > 0 ? s.n - 1 : 0, '#e9dcff'); } g.globalAlpha = 1;
  // 별똥별
  if ((nextStar -= dt) < 0) { nextStar = rnd(4, 11); shoot = { x: rnd(W * .1, W * .9), y: rnd(0, H * .25), t: 0, d: Math.random() < .5 ? 1 : -1 }; }
  if (shoot) { shoot.t += dt; const p = shoot.t * 230; for (let i = 0; i < 34; i++) { const k = p - i * 1.4; if (k < 0) break; g.globalAlpha = (1 - i / 34) * Math.max(0, 1 - shoot.t * 1.2); g.fillStyle = i < 3 ? '#fffaf0' : i < 14 ? css(theme.G[5]) : css(theme.A[4]); g.fillRect(shoot.x + k * shoot.d | 0, shoot.y + k * .45 | 0, i < 2 ? 2 : 1, 1); } g.globalAlpha = 1; if (shoot.t > .9) shoot = null; }
  if (shake && !calm) g.translate(Math.round(rnd(-3, 3) * shake), Math.round(rnd(-3, 3) * shake));
  cloud(0);

  const bob = Math.round(Math.sin(T * .8) * 2), y0 = CY + bob, N = planet.N;
  g.globalAlpha = .82 + .18 * Math.sin(T * 1.6); g.drawImage(glow.c, CX - glow.G, y0 - glow.G); g.globalAlpha = 1;
  const seats = worlds.map((w, i) => {
    let diff = w.targetA - w.ang;
    while (diff > Math.PI) diff -= 6.283;
    while (diff < -Math.PI) diff += 6.283;
    w.ang += diff * Math.min(1, dt * 6);
    if (w.spawn < 1) w.spawn = Math.min(1, w.spawn + dt * 1.35);
    const a = T * .17 + w.ang + .6, ax = Math.min(R * 2.35, W < 420 ? W * .42 : CX - 36), ay = R * (W < 420 ? .62 : .72);
    const sx = CX + Math.cos(a) * ax, sy = y0 + Math.sin(a) * ay + Math.cos(a) * -R * .24 + Math.sin(T * 1.3 + i * 2) * 2;
    if (w.fresh) {
      w.fresh = false;
      burst(sx, sy, 20, 82, [css(theme.G[4]), css(theme.A[5]), '#fff4e2'], .75);
      waves.push({ x: sx, y: sy, r: 4, t: 0, c: css(theme.G[5]), local: true });
    }
    return { w, x: sx, y: sy, z: Math.sin(a) };
  });
  const world = s => {
    if (!sheet.complete || !sheet.naturalWidth) return;
    const t = s.w.spawn;
    if (t < 1) {
      const sc = t < .72 ? (t / .72) * 1.15 : 1.15 - ((t - .72) / .28) * .15;
      const sz = Math.max(8, Math.round(64 * sc)), hs = Math.round(sz / 2);
      g.globalAlpha = clamp(t * 1.7, 0, 1);
      cross(s.x, s.y, Math.max(2, Math.round((1 - t) * 12)), css(theme.G[5]));
      g.drawImage(sheet, s.w.x * 64, s.w.y * 64, 64, 64, Math.round(s.x) - hs, Math.round(s.y) - hs, sz, sz);
      g.globalAlpha = 1;
    } else {
      g.drawImage(sheet, s.w.x * 64, s.w.y * 64, 64, 64, Math.round(s.x) - 32, Math.round(s.y) - 32, 64, 64);
    }
  };
  seats.filter(s => s.z < 0).forEach(world); ringDust(y0, -1); g.drawImage(rings[0].c, CX - rings[0].w, y0 - rings[0].w);
  paintPlanet(T, hot);
  const k = squash > .5 ? 3 : squash > 0 ? 1 : 0;
  if (k) g.drawImage(planet.c, CX - R - k, y0 - R + k, N + k * 2, N - k * 2); else g.drawImage(planet.c, CX - R, y0 - R);
  g.drawImage(rings[1].c, CX - rings[1].w, y0 - rings[1].w); ringDust(y0, 1);
  // 별의 유물: 행성 곁을 도는 빛
  for (let i = 0; i < relics; i++) { const a = -T * (.55 + i % 3 * .12) + i * 2.4, rr = R * (1.12 + (i % 4) * .075); for (let j = 4; j >= 0; j--) { const b = a + j * .07; g.globalAlpha = 1 - j * .2; const x = CX + Math.cos(b) * rr, y = y0 + Math.sin(b) * rr * .94; if (j) { g.fillStyle = css((i % 2 ? theme.G : theme.A)[4]); g.fillRect(x | 0, y | 0, 1, 1); } else cross(x, y, 1 + i % 2, css((i % 2 ? theme.G : theme.A)[5])); } } g.globalAlpha = 1;
  seats.filter(s => s.z >= 0).forEach(world);

  waves = waves.filter(w => { w.t += dt; if (w.t < 0) return true; const r = w.r + w.t * (w.local ? 42 : w.big ? 300 : 80), l = w.local ? .5 : w.big ? 1.2 : .55; g.globalAlpha = Math.max(0, 1 - w.t / l); circle(w.x ?? CX, w.y ?? y0, r, w.c); if (w.big) circle(w.x ?? CX, w.y ?? y0, r - 2, w.c); return w.t < l; }); g.globalAlpha = 1;
  cloud(1); cloud(2);
  // 구입하면 상점에서 행성으로 별이 날아간다
  comets = comets.filter(c => { c.t += dt * 1.9; for (let i = 0; i < 12; i++) { const u = clamp(c.t - i * .022, 0, 1), e = u * u * (3 - 2 * u), x = c.x + (CX - c.x) * e, y = c.y + (y0 - c.y) * e - Math.sin(e * 3.14) * 46; g.globalAlpha = 1 - i / 12; if (i) { g.fillStyle = css(theme.G[4]); g.fillRect(x | 0, y | 0, 1, 1); } else cross(x, y, 3, css(theme.G[5])); } g.globalAlpha = 1; if (c.t >= 1) { burst(CX, y0, c.idle ? 14 : 8, 85, [css(theme.G[4]), '#fff4e2']); hot = Math.min(1.2, hot + .3); return false; } return true; });
  parts = parts.filter(p => { p.t += dt; if (p.t > p.l) return false; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .95; p.vy = p.vy * .95 + 22 * dt; const f = 1 - p.t / p.l; if (p.k > 1 && f > .4) cross(p.x, p.y, f > .7 ? 2 : 1, p.c); else { g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, 1, 1); } return true; });
  live = live.filter(f => { f.fx.update(dt); fxlib.clearFrame(f.frame); f.fx.draw(f.frame); fxlib.composite(f.frame, f.im.data, null); f.q.putImageData(f.im, 0, 0); g.drawImage(f.c, Math.round(f.x), Math.round(f.y)); return !f.fx.done(); });
  if (flash > 0) { g.globalAlpha = calm ? flash * .25 : Math.min(1, flash * 1.1); g.fillStyle = '#fff4e2'; g.fillRect(-4, -4, W + 8, H + 8); g.globalAlpha = 1; }
}
function cloud(i) { const c = clouds[i]; if (!c) return; let x = -Math.floor(T * c.sp % c.w); const y = c.y - Math.round(c.li * 2 + Math.sin(T * .35 + i) * 1.5) - 8; for (; x < W; x += c.w) g.drawImage(c.c, x, y); }
function ringDust(y0, part) { const cs = Math.cos(rings.t), sn = Math.sin(rings.t); for (let i = 0; i < 16; i++) { const a = T * .35 + i * 2.39, u = Math.cos(a) * rings.a * (.8 + i % 5 * .055), v = Math.sin(a) * rings.b * (.8 + i % 5 * .055); if (v * part < 0) continue; const s = Math.sin(T * 3 + i * 1.7); cross(CX + u * cs - v * sn, y0 + u * sn + v * cs, s > .6 ? 1 : 0, '#fff4e2'); } g.globalAlpha = 1; }
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, (now - last) / 1000); last = now; if (document.hidden) return;
  acc += dt; if (acc < 1 / 31) return; draw(Math.min(.1, acc)); acc = 0;
}
addEventListener('resize', () => layout());
// 휴대폰: 상점 높이 바꾸기, 스킬 목록 펼치기
document.getElementById('shop-toggle').addEventListener('click', () => { document.body.classList.toggle('shop-tall'); layout(); });
document.getElementById('active-skills-header-title').parentElement.addEventListener('click', () => document.getElementById('active-skills-wrapper').classList.toggle('open'));
layout(true); scan(); requestAnimationFrame(loop);
})();
