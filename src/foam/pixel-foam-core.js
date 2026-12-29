// GenerativePixelFoam(LP)とスライドの背景が同じ泡網目を描くための共通処理。
// スライドの build_standalone.py / render.py は、末尾の export 行を globalThis のスライド用名前空間への代入に置き換えて埋め込む。
// innerface-pixel-vi-proto-v4.html の泡シード(位置・半径・周期)
const BUBBLES = [
  [0.16, 0.24, 0.22, 0.055, 0.045, 0.05, 0.42, 0.34, 0.58, 0.2], [0.34, 0.18, 0.19, 0.045, 0.055, 0.045, 0.36, 0.46, 0.52, 1.4],
  [0.24, 0.46, 0.23, 0.055, 0.045, 0.055, 0.32, 0.38, 0.48, 2.5], [0.12, 0.78, 0.21, 0.055, 0.045, 0.046, 0.4, 0.3, 0.56, 3.7],
  [0.38, 0.74, 0.24, 0.065, 0.055, 0.052, 0.28, 0.44, 0.44, 4.8], [0.64, 0.26, 0.21, 0.055, 0.055, 0.05, 0.34, 0.36, 0.62, 5.9],
  [0.68, 0.62, 0.25, 0.065, 0.045, 0.056, 0.38, 0.32, 0.46, 0.9], [0.94, 0.2, 0.22, 0.055, 0.055, 0.05, 0.46, 0.28, 0.54, 2.1],
  [0.98, 0.54, 0.24, 0.065, 0.055, 0.054, 0.3, 0.42, 0.5, 3.3], [0.9, 0.84, 0.21, 0.055, 0.045, 0.048, 0.44, 0.36, 0.6, 4.4],
  [1.24, 0.28, 0.25, 0.065, 0.055, 0.056, 0.33, 0.39, 0.47, 5.2], [1.3, 0.66, 0.23, 0.055, 0.055, 0.052, 0.39, 0.31, 0.53, 1.7],
  [1.56, 0.22, 0.24, 0.055, 0.045, 0.054, 0.37, 0.45, 0.49, 2.8], [1.62, 0.58, 0.25, 0.065, 0.055, 0.058, 0.31, 0.37, 0.57, 3.9],
  [1.52, 0.86, 0.21, 0.055, 0.045, 0.046, 0.43, 0.33, 0.51, 5.1], [1.82, 0.4, 0.22, 0.045, 0.055, 0.05, 0.35, 0.41, 0.55, 0.6],
];
const CELL = 8;
// 泡クラスタの外縁(四隅の余白や閉じた外輪郭)を画面外へ出すため、サンプリング座標を中心基準で拡大する
const ZOOM = 1.5;
const UPSCALE = 4;

let grainUrl = "";
// 128×128 の純白黒ノイズタイルを起動時に 1 回だけ作る
function grainTile() {
  if (grainUrl) return grainUrl;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(128, 128);
  let seed = 736928;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = seed >>> 24;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return (grainUrl = c.toDataURL("image/png"));
}

const rgbOf = (hex) => {
  const m = hex.trim().match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  return m ? m.slice(1).map((h) => parseInt(h, 16)) : [228, 74, 126];
};

// 1 フレーム分の泡網目を低解像度 ImageData に描く(ドメインワープ + Power-Voronoi の壁 + メタボール外膜)
function paint(img, t, main, light, twoTone) {
  const { width: gw, height: gh, data: d } = img;
  const n = BUBBLES.length, aspect = gw / gh;
  const cx = new Float32Array(n), cy = new Float32Array(n), wr2 = new Float32Array(n), mr2 = new Float32Array(n);
  BUBBLES.forEach(([bx, by, br, ax, ay, ar, fx, fy, fr, ph], i) => {
    cx[i] = (bx / 1.9) * aspect + Math.sin(t * fx + ph) * ax;
    cy[i] = by + Math.cos(t * fy + ph * 1.3) * ay;
    const r = br + Math.sin(t * fr + ph * 0.7) * ar;
    wr2[i] = r * r;
    mr2[i] = r * 0.72 * (r * 0.72);
  });
  const invH = 1 / gh, wallBand = (invH / ZOOM) * 1.9, lo = 0.9, hi = 1.2;
  for (let py = 0; py < gh; py++) {
    const rawY = 0.5 + ((py + 0.5) * invH - 0.5) / ZOOM;
    for (let px = 0; px < gw; px++) {
      const rawX = aspect * 0.5 + ((px + 0.5) * invH - aspect * 0.5) / ZOOM;
      const ux = rawX + Math.sin(rawY * 5.2 + t * 0.6) * 0.036 + Math.cos(rawX * 3.4 - t * 0.42) * 0.018;
      const uy = rawY + Math.cos(rawX * 4.6 - t * 0.52) * 0.036 + Math.sin(rawY * 3.8 + t * 0.38) * 0.018;
      let b1 = 1e9, b2 = 1e9, field = 0;
      for (let i = 0; i < n; i++) {
        const dx = ux - cx[i], dy = uy - cy[i], dist2 = dx * dx + dy * dy, p = dist2 - wr2[i];
        if (p < b1) { b2 = b1; b1 = p; } else if (p < b2) b2 = p;
        field += mr2[i] / (dist2 + 0.008);
      }
      let k = 0;
      if (field >= lo) {
        if (field <= hi) k = 1 - Math.abs((field - (lo + hi) / 2) / ((hi - lo) / 2));
        const gap = (b2 - b1) / Math.max(0.18, 2 * Math.sqrt(Math.max(0.02, b1 + 0.08)));
        if (gap < wallBand) k = Math.max(k, 1 - gap / wallBand);
      }
      if (k > 0.22) {
        const o = (py * gw + px) * 4, strong = !twoTone || k >= 0.56, c = strong ? main : light;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = strong ? 212 : 185;
      }
    }
  }
}

export { BUBBLES, CELL, ZOOM, UPSCALE, grainTile, rgbOf, paint };
