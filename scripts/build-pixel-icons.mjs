// symbolmark.svg からシンボル・apple-touch-icon・SNS アイコンの PNG を、brand/masters/symbol-master.svg から favicon(白角丸タイル)を、logotypo-yoko.svg から横置きロゴとワードマークの PNG を作る。
// 縮小はすべて面積平均(ボックスフィルタ、アルファ事前乗算)で行い、作り直しても同じバイト列になる。
// あわせて symbolmark.svg のシンボルから、後方互換の太線グラデドットアイコン(SVG。a = 層 A、b = 層 B。どちらも正立の F01 で、配色だけが違う)を生成する。
// 仕様 §4.3 / innerface-pixel-vi-proto-v4.html の buildDilatedSource・drawBigPixelIcon を Node で再現。
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
// ICONS_OUT は再現性の検査(tests/tokens.test.mjs)が別の場所へ書き出すときに使う
const OUT = process.env.ICONS_OUT ? pathToFileURL(`${process.env.ICONS_OUT}/`) : new URL("assets/generated/", root);

const S = 256, PAD = 18, R = 6, THRESHOLD = 0.34;
// 層のグラデ(tokens.json の色。scripts/build-brand-system.mjs の GRADIENTS・OFFSETS・DIRECTION と同じ)。
// t = a·nx + b·ny(nx, ny は有効なドットの外接矩形で 0〜1)。a = 層 A は左下コバルト → 右上の肩サンフラワー、b = 層 B は左上エメラルド → 右下ローズ
const rgbOf = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const STOPS = {
  a: [[0, "#165DFF"], [0.52, "#4E8DFF"], [0.82, "#FFDA47"], [1, "#F5B800"]].map(([o, h]) => [o, rgbOf(h)]), // cobalt-500 → cobalt-400 → gold-300 → gold-500
  b: [[0, "#46BC98"], [0.48, "#46BC98"], [0.86, "#F26E9A"], [1, "#E44A7E"]].map(([o, h]) => [o, rgbOf(h)]), // emerald-400 → rose-400 → rose-500
};
const DIRECTION = { a: { origin: [0, 1], a: 0.55, b: -0.45 }, b: { origin: [0, 0], a: 0.45, b: 0.55 } };

// 正方形の PNG(officialSymbol を contain で中央に置いたもの)から取る。縦長の原図を正方形へ引き伸ばさない
async function symbolAlpha(symbolPng) {
  const { data } = await sharp(symbolPng)
    .ensureAlpha()
    .resize(S - PAD * 2, S - PAD * 2, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alpha = new Uint8Array(S * S);
  // v4 の原図(220px)はアルファを 128 で 2 値化したもの。同じ前処理で揃える
  for (let i = 0; i < S * S; i++) alpha[i] = data[i * 4 + 3] >= 128 ? 255 : 0;
  return alpha;
}

// 半径 r の円形ダイレーション(アルファの最大値)
function dilate(alpha, r) {
  const offsets = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++)
      if (dx * dx + dy * dy <= r * r + 0.5) offsets.push([dx, dy]);
  const out = new Uint8Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let m = 0;
      for (const [dx, dy] of offsets) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < S && ny >= 0 && ny < S && alpha[ny * S + nx] > m) m = alpha[ny * S + nx];
      }
      out[y * S + x] = m;
    }
  return out;
}

// grid×grid へ縮小し、しきい値以上のセルを有効にする。
// v4 はブラウザの drawImage(既定の低品質 = バイリニア)で縮小しているので、セル中心のバイリニア補間で再現する
function toMask(alpha, grid) {
  const at = (x, y) => alpha[Math.min(S - 1, Math.max(0, y)) * S + Math.min(S - 1, Math.max(0, x))];
  const mask = [];
  for (let gy = 0; gy < grid; gy++)
    for (let gx = 0; gx < grid; gx++) {
      const sx = ((gx + 0.5) * S) / grid - 0.5, sy = ((gy + 0.5) * S) / grid - 0.5;
      const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
      const a = at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy;
      mask.push(a / 255 >= THRESHOLD);
    }
  return mask;
}

// 層の向きの対角グラデ。box は有効なドットの外接矩形 [x0, y0, x1, y1](セルの中心で測る)
// stops は [位置, RGB] の並び(位置は 0〜1 の昇順)
function color(x, y, box, layer) {
  const stops = STOPS[layer], { origin, a, b } = DIRECTION[layer];
  const nx = (x - box[0]) / Math.max(1, box[2] - box[0]), ny = (y - box[1]) / Math.max(1, box[3] - box[1]);
  const c = Math.max(0, Math.min(1, a * (nx - origin[0]) + b * (ny - origin[1])));
  const i1 = Math.max(1, stops.findIndex(([at]) => at >= c)), [a0, c0] = stops[i1 - 1], [a1, c1] = stops[i1];
  const f = a1 > a0 ? Math.min(1, Math.max(0, (c - a0) / (a1 - a0))) : 0;
  return c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
}

const hex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

// 正立のまま置く(上下反転しない)。layer は "a" / "b"
function svgOf(mask, grid, layer) {
  const on = mask.flatMap((v, i) => (v ? [[i % grid, Math.floor(i / grid)]] : []));
  const box = [Math.min(...on.map((p) => p[0])), Math.min(...on.map((p) => p[1])), Math.max(...on.map((p) => p[0])), Math.max(...on.map((p) => p[1]))];
  const rects = on.map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${hex(color(x, y, box, layer))}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid} ${grid}" width="${grid}" height="${grid}" shape-rendering="crispEdges">${rects.join("")}</svg>\n`;
}

// 1 軸の面積平均。出力の 1 画素が覆う入力区間 [o*r, (o+1)*r) を、端数の被覆も重みに入れて平均する
function boxAxis(src, w, h, ow, horizontal) {
  const n = horizontal ? w : h, lines = horizontal ? h : w, r = n / ow;
  const out = new Float64Array((horizontal ? ow * h : w * ow) * 4);
  for (let l = 0; l < lines; l++)
    for (let o = 0; o < ow; o++) {
      const s0 = o * r, s1 = s0 + r, acc = [0, 0, 0, 0];
      for (let i = Math.floor(s0); i < Math.min(n, Math.ceil(s1)); i++) {
        const wt = Math.min(i + 1, s1) - Math.max(i, s0);
        const si = (horizontal ? l * w + i : i * w + l) * 4;
        for (let k = 0; k < 4; k++) acc[k] += src[si + k] * wt;
      }
      const di = (horizontal ? l * ow + o : o * w + l) * 4;
      for (let k = 0; k < 4; k++) out[di + k] = acc[k] / r;
    }
  return out;
}

// 事前乗算の画像を ow×oh へ面積平均で縮小し、アルファにガンマ(gamma)を掛けて、bg(不透明の地色)があれば合成した 8bit RGBA を返す
export function boxResize({ px, w, h }, ow, oh, { gamma = 1, bg = null } = {}) {
  const p = boxAxis(boxAxis(px, w, h, ow, true), ow, h, oh, false);
  const out = Buffer.alloc(ow * oh * 4);
  for (let i = 0; i < ow * oh; i++) {
    const a = p[i * 4 + 3];
    const rgb = [0, 1, 2].map((k) => (a > 0 ? p[i * 4 + k] / a : 0));
    const a2 = a ** gamma;
    if (bg) out.set([...rgb.map((v, k) => Math.round(v * a2 + bg[k] * (1 - a2))), 255], i * 4);
    else out.set([...rgb.map(Math.round), Math.round(a2 * 255)], i * 4);
  }
  return out;
}

// 8bit RGBA を size×size の地(bg、null なら透明)の中央に置いて PNG にする
export async function png(rgba, w, h, size = w, bg = null) {
  let img = sharp(rgba, { raw: { width: w, height: h, channels: 4 } });
  if (size !== w) {
    const pad = (size - w) / 2;
    img = sharp(await img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: bg ? { r: bg[0], g: bg[1], b: bg[2], alpha: 1 } : { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer(), { raw: { width: size, height: size, channels: 4 } });
  }
  // 地色があれば不透明なのでアルファの面を落とす
  return (bg ? img.removeAlpha() : img).png({ compressionLevel: 9 }).toBuffer();
}

// PNG を埋め込んだ ICO コンテナ
export function icoOf(entries) {
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach(({ size, png }, i) => {
    const o = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, o);
    header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt16LE(1, o + 4);
    header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(png.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.png)]);
}

export const PAPER = [246, 246, 245], WHITE = [255, 255, 255];

// ---------- 公式原版 SVG のラスター化(PNG 埋め込みと純ベクターの両方) ----------

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`))?.[1];
const viewBoxOf = (text) => {
  const root = text.match(/<svg\b[^>]*>/)?.[0] ?? "";
  const vb = attr(root, "viewBox")?.trim().split(/[\s,]+/).map(Number);
  return vb?.length === 4 ? vb : [0, 0, parseFloat(attr(root, "width")), parseFloat(attr(root, "height"))];
};

// SVG を sharp(librsvg)で描く。viewBox の 1 単位を scale px にする
async function renderWhole(text, vw, vh, scale) {
  const buf = Buffer.from(text), w = Math.round(vw * scale), h = Math.round(vh * scale);
  const { width } = await sharp(buf).metadata();
  const data = await sharp(buf, { density: (72 * w) / width }).resize(w, h, { fit: "fill" }).ensureAlpha().raw().toBuffer();
  return { data, w, h };
}

// SVG を viewBox の窓どおりに RGBA(8bit・事前乗算なし)へ描く。
// Illustrator 書き出しの PNG 埋め込みで、<image> が平行移動だけ・宣言の寸法が画素数どおり・ほかに見える図形がないときは、
// PNG を transform の位置へ画素のまま重ねる(1 枚だけなら重ねずに切り出す。従来と同じバイト列)。
// それ以外(純ベクター、拡大縮小や行列の transform、親の <g> の transform、図形との混在)は SVG ごと sharp で描く。
export async function rasterSvg(text, scale = 1) {
  const [vx, vy, vw, vh] = viewBoxOf(text);
  if (![vx, vy, vw, vh].every(Number.isFinite) || vw <= 0 || vh <= 0) throw new Error("原版 SVG に viewBox か width・height が要ります");
  const tags = [...text.matchAll(/<image\b[^>]*>/g)].map(([tag]) => tag);
  const rest = text.replace(/<image\b[^>]*>/g, "");
  const translateOnly = (tag) => { const t = attr(tag, "transform"); return !t || /^\s*translate\(\s*[-\d.]+(?:[\s,]+[-\d.]+)?\s*\)\s*$/.test(t); };
  const images = await Promise.all(tags.map(async (tag) => {
    const b64 = tag.match(/base64,([A-Za-z0-9+/=]+)/)?.[1];
    if (!b64) return null;
    const input = Buffer.from(b64, "base64");
    const { width, height } = await sharp(input).metadata();
    if (!translateOnly(tag) || +attr(tag, "width") !== width || +attr(tag, "height") !== height) return null;
    const [tx, ty] = (tag.match(/translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?/)?.slice(1) ?? []).map((v) => +v || 0);
    return { input, width, height, x: Math.round((+attr(tag, "x") || 0) + (tx || 0) - vx), y: Math.round((+attr(tag, "y") || 0) + (ty || 0) - vy) };
  }));
  const simple = images.length > 0 && scale === 1 && images.every(Boolean) && !/\btransform\s*=/.test(rest)
    && !inkBox(await renderWhole(rest, vw, vh, 1));
  if (!simple) return { ...(await renderWhole(text, vw, vh, scale)), vector: !tags.length };
  if (images.length === 1) {
    const [{ input, x, y, width, height }] = images;
    if (x <= 0 && y <= 0 && x + width >= vw && y + height >= vh) {
      const data = await sharp(input).ensureAlpha().extract({ left: -x, top: -y, width: vw, height: vh }).raw().toBuffer();
      return { data, w: vw, h: vh, vector: false };
    }
  }
  // 画布の外へはみ出す分だけ土台を広げて重ね、viewBox の窓を切り出す
  const ox = Math.max(0, ...images.map((i) => -i.x)), oy = Math.max(0, ...images.map((i) => -i.y));
  const cw = Math.max(vw, ...images.map((i) => i.x + i.width)) + ox;
  const ch = Math.max(vh, ...images.map((i) => i.y + i.height)) + oy;
  const canvas = await sharp({ create: { width: cw, height: ch, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(images.map((i) => ({ input: i.input, left: i.x + ox, top: i.y + oy }))).raw().toBuffer();
  const data = await sharp(canvas, { raw: { width: cw, height: ch, channels: 4 } }).extract({ left: ox, top: oy, width: vw, height: vh }).raw().toBuffer();
  return { data, w: vw, h: vh, vector: false };
}

// アルファが 0 でない画素の外接矩形(端を含む)。何も描かれていなければ null
export function inkBox({ data, w, h }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

// 原版の余白が viewBox の 1% を超えていたら知らせる(余白は組み合わせの間隔とクリアスペースを黙ってずらす)
export function warnLoose(r, name) {
  const b = inkBox(r);
  if (!b) throw new Error(`${name}: 何も描かれていません`);
  const gaps = [b.x0, b.y0, r.w - 1 - b.x1, r.h - 1 - b.y1];
  if (gaps.some((g) => g > Math.max(r.w, r.h) * 0.01))
    console.warn(`警告 ${name}: インクの外接矩形と viewBox の間に余白があります(左 ${gaps[0]}・上 ${gaps[1]}・右 ${gaps[2]}・下 ${gaps[3]}px、${r.w}×${r.h} で計測)。viewBox をインクに密着させてください`);
  return b;
}

export const premulOf = ({ data, w, h }) => {
  const px = new Float64Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) px[i * 4 + k] = data[i * 4 + k] * a;
    px[i * 4 + 3] = a;
  }
  return { px, w, h };
};

// 公式シンボル(symbolmark*.svg)を 800×800 の事前乗算画像にする。正方形でなければ透明で余白を足して中央に置く
export async function officialSymbol(text, name = "symbolmark.svg") {
  const [, , vw, vh] = viewBoxOf(text);
  let r = await rasterSvg(text, 800 / Math.max(vw, vh));
  warnLoose(r, name);
  if (r.w !== 800 || r.h !== 800)
    r = { data: await sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } }).resize(800, 800, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer(), w: 800, h: 800 };
  return premulOf(r);
}

// 公式横組み(logotypo-yoko*.svg)。高さは viewBox の窓のまま、左右はインクの外接矩形から 4 単位ずつ空けて切り、高さ 200px に縮める
export async function officialYoko(text) {
  const [, , , vh] = viewBoxOf(text);
  const r = await rasterSvg(text, 500 / vh);
  const b = inkBox(r);
  if (!b) throw new Error("logotypo-yoko: 何も描かれていません");
  const left = Math.max(0, b.x0 - 4), right = Math.min(r.w, b.x1 + 1 + 4);
  return sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } })
    .extract({ left, top: 0, width: right - left, height: r.h })
    .resize(Math.ceil(((right - left) * 200) / r.h), 200, { fit: "fill", kernel: "linear" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// 公式縦組み(logotypo*.svg)。viewBox の窓をそのまま 400×400 にする
export async function officialTate(text) {
  const [, , vw, vh] = viewBoxOf(text);
  const r = await rasterSvg(text, 800 / Math.max(vw, vh));
  return sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } })
    .resize(400, 400, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: "linear" })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// build-brand-system.mjs が縮小と PNG 化の関数を読み込むので、直接実行したときだけ書き出す
async function main() {
  const read = (f) => readFile(new URL(f, root), "utf8");
  const symbolText = await read("assets/symbolmark.svg");
  // symbolmark.svg(層 B)は PNG 埋め込みでも純ベクターでもよい。正方形でない原版は 800×800 の中央に contain で置く
  const symbol = await officialSymbol(symbolText);
  // 後方互換のドットアイコンも同じ正方形から作る(縦横比を保つ)
  const dotSource = await png(boxResize(symbol, 800, 800), 800, 800);
  const yoko = await officialYoko(await read("assets/logotypo-yoko.svg"));
  // ワードマークは brand/masters/wordmark-master.svg(Newsreader のアウトライン、viewBox はインクに密着)を主墨で高さ 448px に描き、
  // 縦横比を保って高さ 224px へ面積平均で縮める(幅を決め打ちにすると字が横に潰れる)
  const wordmarkText = (await read("brand/masters/wordmark-master.svg")).replace(/currentColor/g, "#141413");
  const word = premulOf(await rasterSvg(wordmarkText, 448 / viewBoxOf(wordmarkText)[3]));
  const wordW = Math.round((word.w * 224) / word.h);

  // ドットアイコンは正立の F01 のマスクをそのまま使う(層 A・B とも上下反転しない)
  const dilated = dilate(await symbolAlpha(dotSource), R);
  const m18 = toMask(dilated, 18), m16 = toMask(dilated, 16);

  await mkdir(OUT, { recursive: true });
  // favicon は粒状原版の縮小をやめ、brand/generated/logos/favicon-*-b.png と同じ純ベクターの白角丸タイル(層 B)にする。
  // build-brand-system.mjs はこのファイルを読み込むので、循環しないよう書き出しのときだけ動的に読む
  const { faviconRaster } = await import("./build-brand-system.mjs");
  const fav = await faviconRaster("b");
  const files = {
    "pixel-mark-18-a.svg": svgOf(m18, 18, "a"),
    "pixel-mark-18-b.svg": svgOf(m18, 18, "b"),
    "pixel-mark-16-a.svg": svgOf(m16, 16, "a"),
    "pixel-mark-16-b.svg": svgOf(m16, 16, "b"),
    "symbolmark.png": await png(boxResize(symbol, 400, 400), 400, 400),
    "favicon-16.png": fav.png16,
    "favicon-32.png": fav.png32,
    "favicon.ico": fav.ico,
    "apple-touch-icon.png": await png(boxResize(symbol, 136, 136, { bg: PAPER }), 136, 136, 180, PAPER),
    "social-icon-512.png": await png(boxResize(symbol, 384, 384, { bg: WHITE }), 384, 384, 512, WHITE),
    "wordmark.png": await png(boxResize(word, wordW, 224), wordW, 224),
    "logotypo-yoko.png": yoko,
    // 層 A(コバルト×サンフラワー)。BrandMark layer="a" が使う。原版は旧名のまま *-b.svg
    "symbolmark-a.png": await png(boxResize(await officialSymbol(await read("assets/symbolmark-b.svg"), "symbolmark-b.svg"), 400, 400), 400, 400),
    "logotypo-yoko-a.png": await officialYoko(await read("assets/logotypo-yoko-b.svg")),
    // 公式パック v4 の 20×20 ドットマーク(png/pixel-mark-20.png)をそのまま写す
    "pixel-mark-20.png": await readFile(new URL("assets/pixel-mark-20.png", root)),
  };
  for (const [name, body] of Object.entries(files)) await writeFile(new URL(name, OUT), body);
  console.log(`icons: ${Object.keys(files).length} files, 18x18 dots=${m18.filter(Boolean).length}, 16x16 dots=${m16.filter(Boolean).length}`);
}

// main は favicon のために build-brand-system.mjs を読み、そちらがこのファイルを読む。top-level await で待つと
// このモジュールの評価が終わらず循環が止まるので、評価を終えてから走らせる
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e); process.exitCode = 1; });
