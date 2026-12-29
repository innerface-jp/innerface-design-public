// brand/masters の原版(symbol-master.svg・wordmark-master.svg・任意で白抜き用の symbol-white-master.svg・wordmark-white-master.svg と 16/24px 用の symbol-micro-master.svg)と tokens/tokens.json から、
// ロゴ 4 体系(シンボル・ワードマーク・組み合わせ・マイクロ／アプリアイコン)× 5 配色を brand/generated/ へ、
// 独自アイコン 18 点を brand/icons/ へ、それらとトークン・brand.md・泡網目を埋め込んだ単一 HTML のブランドガイドを brand/index.html へ書き出す。時刻や絶対パスを含めないので、作り直しても同じバイト列になる。
// 原版の色指定(fill / stroke の属性・style・<style> のクラス・未指定の既定黒)はすべて配色ごとの塗りへ置き換える。
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { buildCss, semanticOf } from "./build-tokens.mjs";
import sharp from "sharp";
import { boxResize, png, icoOf, PAPER, WHITE, rasterSvg, warnLoose, inkBox as inkBoxOf, officialSymbol, officialYoko, officialTate, premulOf } from "./build-pixel-icons.mjs";

const root = new URL("../", import.meta.url);
// BRAND_OUT は再現性の検査が別の場所へ書き出すときに使う
const OUT = process.env.BRAND_OUT ? pathToFileURL(`${process.env.BRAND_OUT}/`) : new URL("brand/", root);
const MASTERS = process.env.BRAND_MASTERS ? pathToFileURL(`${process.env.BRAND_MASTERS}/`) : new URL("brand/masters/", root);
// 公式粒状原版(symbolmark*.svg・logotypo*.svg)の置き場。検査で別の場所の原版を読ませるときは BRAND_ASSETS
const ASSETS = process.env.BRAND_ASSETS ? pathToFileURL(`${process.env.BRAND_ASSETS}/`) : new URL("assets/", root);

const tokens = JSON.parse(await readFile(new URL("tokens/tokens.json", root), "utf8"));
const c = Object.fromEntries(Object.entries(tokens.primitive.color).filter(([k]) => !k.startsWith("$")).map(([k, t]) => [k, t.$value]));

// 組版の比率(公式パック v4 の lockup-horizontal-mono.svg・lockup-stacked-mono.svg を、配置済みのパスのベジェの外接矩形で測った値)。
// シンボルのインクの高さを 100 とした座標で組む。
// 横組み: シンボルのインク y = 43.1177〜214.0013、ワードマークのインク y = 61.10〜176.74(V2_br_bold で炎の先端が下がり、シンボルの上端だけが変わった)。
// x ハイトの中心 138.9 を円の中心 132.0 とインクの重心 145.2 のあいだに置いてある。間隔はシンボルのインクの幅の 0.33 倍(実測 54.107 / 163.943 = 0.3300)。
// 縦組み: シンボルのインク y = 57.8596〜233.8364、ワードマークのインク y = 265.80〜342.17(左右の中心はそろえる)
const S = 100;
const COMBO = { wordmarkHeight: (176.74 - 61.10) / (214.0013 - 43.1177), wordmarkTop: (61.10 - 43.1177) / (214.0013 - 43.1177), gapOfSymbolWidth: 0.33 };
const STACK = { wordmarkHeight: (342.17 - 265.80) / (233.8364 - 57.8596), gap: (265.80 - 233.8364) / (233.8364 - 57.8596) };
const CLEARSPACE = 0.5; // シンボル高に対する比率

const GRADIENTS = {
  // 層 A (プロトコル・DB): 左下と中央はコバルト、右上の肩だけサンフラワー
  "layer-a": [c["cobalt-500"], c["cobalt-400"], c["gold-300"], c["gold-500"]],
  // 層 B (対話の場・LP・ポスター): 左上のエメラルドから右下のローズへ
  "layer-b": [c["emerald-400"], c["emerald-400"], c["rose-400"], c["rose-500"]],
};
// 4 色グラデの stop の位置と向き(公式パック v4 の _build_pack.py と同じ)。t = a·nx + b·ny(nx, ny はインクの外接矩形で 0〜1)。
// 層 B は t = 0.45·nx + 0.55·ny(左上 → 右下)、層 A は t = 0.55·nx + 0.45·(1 − ny)(左下 → 右上の肩)
const OFFSETS = { "layer-a": [0, 0.52, 0.82, 1], "layer-b": [0, 0.48, 0.86, 1] };
const DIRECTION = { "layer-a": { origin: [0, 1], a: 0.55, b: -0.45 }, "layer-b": { origin: [0, 0], a: 0.45, b: 0.55 } };
// 32px 以下では淡い中間色が地に溶けるので、1 段濃い色に置き換える(層 A の肩は茶色に寄らないよう gold-500)
const MICRO_GRADIENTS = {
  "layer-a": [c["cobalt-600"], c["cobalt-500"], c["gold-500"], c["gold-500"]],
  "layer-b": [c["emerald-600"], c["emerald-500"], c["rose-400"], c["rose-500"]],
};
// ワードマーク単体のグラデ。字は細いので、地 #F6F6F5 に文字で AA(4.5:1)を満たす濃い 2 色だけで塗り、語尾が地に溶けないようにする
const WORDMARK_GRADIENTS = {
  "layer-a": [c["cobalt-600"], c["gold-700"]],
  "layer-b": [c["emerald-600"], c["rose-600"]],
};
const SOLIDS = { "mono-ink": c["ink-950"], ink: c["ink-950"], "inverse-white": c.white, stamp: c["cobalt-600"] };
const GROUND = { light: c["paper-50"], dark: c["ink-950"] };
const groundOf = (colorway) => (colorway === "inverse-white" ? "dark" : "light");

// ---------- 原版の読み込みと正規化 ----------

const SHAPES = new Set(["path", "circle", "ellipse", "rect", "polygon", "polyline", "line"]);
const SKIP = new Set(["defs", "clipPath", "mask", "pattern", "marker", "symbol", "linearGradient", "radialGradient", "filter"]);
const STRIP = /<\?xml[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<!--[\s\S]*?-->|<(title|desc|metadata|style|linearGradient|radialGradient)\b[\s\S]*?<\/\1>/g; // 原版のグラデは配色で塗り直すので使わない

const attrOf = (attrs, name) => attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`))?.[1];
const styleOf = (attrs, prop) => attrOf(attrs, "style")?.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`))?.[1].trim();

function parseMaster(text, name, prefix) {
  if (/<(image|text|foreignObject)\b/.test(text)) throw new Error(`${name}: <image>・<text>・<foreignObject> は使えません。アウトライン化した純ベクターの SVG を置いてください`);
  const rootTag = text.match(/<svg\b([^>]*)>/);
  if (!rootTag) throw new Error(`${name}: <svg> がありません`);
  const vb = attrOf(rootTag[1], "viewBox")?.trim().split(/[\s,]+/).map(Number);
  const viewBox = vb?.length === 4 ? vb : [0, 0, parseFloat(attrOf(rootTag[1], "width")), parseFloat(attrOf(rootTag[1], "height"))];
  if (viewBox.some((v) => !Number.isFinite(v)) || viewBox[2] <= 0 || viewBox[3] <= 0) throw new Error(`${name}: viewBox か width・height が要ります`);
  // インクの外接矩形 [x0, y0, x1, y1]。正方形の画布に描く原版(F01 は 256×256)は data-ink-box で宣言する。宣言がなければ viewBox がインクに密着しているとみなす
  const declared = attrOf(rootTag[1], "data-ink-box")?.trim().split(/[\s,]+/).map(Number);
  if (declared && (declared.length !== 4 || declared.some((v) => !Number.isFinite(v)) || declared[2] <= declared[0] || declared[3] <= declared[1])) throw new Error(`${name}: data-ink-box は "x0 y0 x1 y1" の 4 つの数です`);
  const inkBox = declared ?? [viewBox[0], viewBox[1], viewBox[0] + viewBox[2], viewBox[1] + viewBox[3]];

  // <style> のクラス規則(Illustrator の .cls-1 {fill: …} 形式)
  const classes = {};
  for (const [, body] of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g))
    for (const [, sel, decl] of body.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g))
      for (const s of sel.split(",")) {
        const cls = s.trim().match(/^\.([\w-]+)$/)?.[1];
        if (!cls) continue;
        for (const [, k, v] of decl.matchAll(/(fill|stroke|stroke-width)\s*:\s*([^;]+)/g)) (classes[cls] ??= {})[k] = v.trim();
      }

  const inner = text.slice(rootTag.index + rootTag[0].length, text.lastIndexOf("</svg>")).replace(STRIP, "");
  // タグ列を追い、図形ごとに継承込みの fill / stroke を確定させる
  const tokensOut = [];
  const stack = [{ fill: "paint", stroke: "none", strokeWidth: 1, skip: false }];
  let last = 0;
  for (const m of inner.matchAll(/<(\/?)([A-Za-z][\w:.-]*)([^>]*?)(\/?)>/g)) {
    tokensOut.push(inner.slice(last, m.index));
    last = m.index + m[0].length;
    const [, close, tag, rawAttrs, selfClose] = m;
    if (close) { stack.pop(); tokensOut.push(m[0]); continue; }
    const parent = stack.at(-1);
    // id と参照(href="#…"・url(#…))に同じ接頭辞を付け、2 つの原版や複数の配置で id が重ならないようにする
    const attrs = rawAttrs.replace(/\s(id|href|xlink:href|clip-path|mask|filter)\s*=\s*(["'])([^"']*)\2/g, (all, k, q, v) => {
      const nv = k === "id" ? prefix + v : k.endsWith("href") ? v.replace(/^#/, `#${prefix}`) : v.replace(/url\(#/g, `url(#${prefix}`);
      return ` ${k}=${q}${nv}${q}`;
    });
    const cls = (attrOf(attrs, "class") ?? "").split(/\s+/).map((k) => classes[k] ?? {});
    const pick = (prop) => styleOf(attrs, prop) ?? cls.reduce((v, r) => r[prop] ?? v, undefined) ?? attrOf(attrs, prop);
    const paintOf = (v, inherited) => (v === undefined || v === "inherit" ? inherited : v === "none" || v === "transparent" ? "none" : "paint");
    const self = {
      fill: paintOf(pick("fill"), parent.fill),
      stroke: paintOf(pick("stroke"), parent.stroke),
      strokeWidth: parseFloat(pick("stroke-width")) || parent.strokeWidth,
      skip: parent.skip || SKIP.has(tag),
    };
    if (!selfClose) stack.push(self);
    if (self.skip || !(SHAPES.has(tag) || tag === "g" || tag === "use")) { tokensOut.push(`<${tag}${attrs}${selfClose ? "/" : ""}>`); continue; }
    // 色に関わる指定を外し、図形にだけ確定値を付け直す
    const clean = attrs
      .replace(/\s(fill|stroke|stroke-width|class)\s*=\s*(["'])[^"']*\2/g, "")
      .replace(/\sstyle\s*=\s*(["'])([^"']*)\1/, (all, q, s) => {
        const rest = s.split(";").map((d) => d.trim()).filter((d) => d && !/^(fill|stroke|stroke-width)\s*:/.test(d)).join(";");
        return rest ? ` style=${q}${rest}${q}` : "";
      });
    tokensOut.push(SHAPES.has(tag) ? { tag, attrs: clean, selfClose, ...self } : `<${tag}${clean}${selfClose ? "/" : ""}>`);
  }
  tokensOut.push(inner.slice(last));
  // paint: 塗り(色か url(#…)), bold: 光学補正で足す線幅(原版の単位)
  const render = (paint, bold = 0) => tokensOut.map((t) => {
    if (typeof t === "string") return t;
    let a = t.attrs + ` fill="${t.fill === "paint" ? paint : "none"}"`;
    if (t.stroke === "paint") a += ` stroke="${paint}" stroke-width="${round(t.strokeWidth + bold)}"`;
    else if (bold > 0 && t.fill === "paint") a += ` stroke="${paint}" stroke-width="${round(bold)}" stroke-linejoin="round" stroke-linecap="round"`;
    return `<${t.tag}${a}${t.selfClose ? "/" : ""}>`;
  }).join("").replace(/\n\s*\n/g, "\n").trim();
  return { viewBox, inkBox, inkW: inkBox[2] - inkBox[0], inkH: inkBox[3] - inkBox[1], render };
}

const round = (v) => +(+v).toFixed(3);
const fmt = (v) => String(round(v));

// ---------- 配色と配置 ----------

// グラデはインクの外接矩形に層の向きで掛ける(t = a·nx + b·ny)。userSpaceOnUse なので字やパスごとにやり直さない。
// 矩形が正方形でなくても objectBoundingBox と同じ t になるよう、終点は p1 + g / |g|²(g = (a / w, b / h))に置く。t = 1 は向きの先の角にちょうど届く
function gradientDef(id, colorway, [x0, y0, x1, y1], table = GRADIENTS) {
  const stops = table[colorway];
  const w = x1 - x0, h = y1 - y0, { origin, a, b } = DIRECTION[colorway];
  const gx = a / w, gy = b / h, n = gx * gx + gy * gy, px = x0 + origin[0] * w, py = y0 + origin[1] * h;
  const offsets = stops.length === 4 ? OFFSETS[colorway] : stops.map((_, i) => i / (stops.length - 1));
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${fmt(px)}" y1="${fmt(py)}" x2="${fmt(px + gx / n)}" y2="${fmt(py + gy / n)}">${stops.map((s, i) => `<stop offset="${offsets[i]}" stop-color="${s}"/>`).join("")}</linearGradient>`;
}

// 原版を、インクの外接矩形の左上が (x, y)・インクの高さが h になるよう置く。gradient 配色なら defs にグラデを足して url で塗る。
// シンボルは正立の 1 向きだけ(上下反転・回転はしない)
function place(master, colorway, { x, y, h, id, defs, bold = 0, table = GRADIENTS }) {
  const [ix, iy] = master.inkBox;
  const k = h / master.inkH;
  let paint = SOLIDS[colorway];
  if (GRADIENTS[colorway]) {
    defs.push(gradientDef(id, colorway, master.inkBox, table));
    paint = `url(#${id})`;
  }
  return `<g transform="translate(${fmt(x - ix * k)} ${fmt(y - iy * k)}) scale(${+k.toFixed(5)})">${master.render(paint, bold / k)}</g>`;
}

function svg({ w, h, body, defs = [], size, label, extra = "" }) {
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(w)} ${fmt(h)}"${dims} role="img" aria-label="${label}"${extra}>${defs.length ? `<defs>${defs.join("")}</defs>` : ""}${body}</svg>\n`;
}

// favicon(公式パック v4 の favicon-{a,b}.svg と同じ設計): 地色 paper-50 #F6F6F5 の角丸タイル(角丸 22% = 32 で rx 7・16 で rx 3.5)と、
// 内側に主墨 0.12 の 1px 極細枠を引き、正立のシンボルを層の主色の単色で置く(層 B = emerald-600 #0F7356、層 A = cobalt-600 #1148C8)。
// シンボルはインクの外接矩形の中心をタイルの中心に合わせ、インクの長辺を 32px で 23.0・16px で 11.6 にする。
// size は描く大きさ(px)で、16 と 32 で光学的な太らせ量(同色の線、角と線端は丸め)を変える。書き出す favicon-{a,b}.svg は 32 版。
// PNG と ICO は大きさごとの版を 8 倍で描いて面積平均で縮める
const FAVICON_TILE = { fill: c["paper-50"], stroke: c["ink-950"], strokeOpacity: 0.12 };
const FAVICON_INK = { a: c["cobalt-600"], b: c["emerald-600"] };
const FAVICON_BOLD = { 16: 0.8, 32: 0.7 };
const FAVICON_INK_SIZE = { 16: 11.6, 32: 23.0 };
export function faviconSvg(layer, size = 32, text = symbolText) {
  const id = `if-favicon-${size}-${layer}`;
  const master = parseMaster(text, "symbol-master.svg", `${id}-`);
  const [ix0, iy0, ix1, iy1] = master.inkBox;
  const k = FAVICON_INK_SIZE[size] / Math.max(master.inkW, master.inkH), rx = (size * 7) / 32;
  const tile = `<rect width="${size}" height="${size}" rx="${rx}" fill="${FAVICON_TILE.fill}"/>`
    + `<rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" rx="${rx - 0.5}" fill="none" stroke="${FAVICON_TILE.stroke}" stroke-opacity="${FAVICON_TILE.strokeOpacity}" stroke-width="1"/>`;
  const transform = `translate(${(size / 2 - (k * (ix0 + ix1)) / 2).toFixed(3)} ${(size / 2 - (k * (iy0 + iy1)) / 2).toFixed(3)}) scale(${k.toFixed(5)})`;
  const body = `${tile}<g transform="${transform}">${master.render(FAVICON_INK[layer], FAVICON_BOLD[size] / k)}</g>`;
  return svg({ w: size, h: size, size, body, label: "innerface" });
}
export async function faviconRaster(layer, text = symbolText) {
  const at = async (size) => png(boxResize(premulOf(await rasterSvg(faviconSvg(layer, size, text), 8)), size, size), size, size);
  const png16 = await at(16), png32 = await at(32);
  return { png16, png32, ico: icoOf([{ size: 16, png: png16 }, { size: 32, png: png32 }]) };
}

// ---------- 生成 ----------

const symbolText = await readFile(new URL("symbol-master.svg", MASTERS), "utf8");
const wordmarkText = await readFile(new URL("wordmark-master.svg", MASTERS), "utf8");
// 置き場にないときは null(白抜きは墨の原版、16px・24px は symbol-master.svg を太らせて使う)
const optional = async (name) => { const u = new URL(name, MASTERS); return existsSync(u) ? readFile(u, "utf8") : null; };
const microText = await optional("symbol-micro-master.svg");
// 白抜き用(暗い地で太って見えないよう細らせた版)。墨の原版と同じ位置に置く
const symbolWhiteText = await optional("symbol-white-master.svg");
const wordmarkWhiteText = await optional("wordmark-white-master.svg");

export function buildLogos(symbolText, wordmarkText, microText = null, { symbolWhiteText = null, wordmarkWhiteText = null } = {}) {
  const files = {};
  const entries = [];
  const add = (file, meta, content) => { files[file] = content; entries.push({ file: `logos/${file}`, ...meta }); };
  // 白抜き(inverse-white)は白抜き用の原版があればそれを、なければ墨の原版を使う
  const sym = (prefix, cw) => (cw === "inverse-white" && symbolWhiteText ? parseMaster(symbolWhiteText, "symbol-white-master.svg", prefix) : parseMaster(symbolText, "symbol-master.svg", prefix));
  const micro = (prefix) => (microText ? parseMaster(microText, "symbol-micro-master.svg", prefix) : sym(prefix));
  const wm = (prefix, cw) => (cw === "inverse-white" && wordmarkWhiteText ? parseMaster(wordmarkWhiteText, "wordmark-white-master.svg", prefix) : parseMaster(wordmarkText, "wordmark-master.svg", prefix));
  // 縦横比はインクの外接矩形で測る。白抜き用の原版も墨の原版の矩形で置く(公式パックと同じ配置)
  const symAspect = (() => { const m = sym("x"); return m.inkW / m.inkH; })();
  const wmAspect = (() => { const m = wm("x"); return m.inkW / m.inkH; })();
  const symbolColorways = ["layer-a", "layer-b", "mono-ink", "inverse-white", "stamp"];

  // ① Symbol(インクに密着した枠)
  for (const cw of symbolColorways) {
    const id = `if-symbol-${cw}`, defs = [];
    const w = S * symAspect;
    const body = place(sym(`${id}-`, cw), cw, { x: 0, y: 0, h: S, id: `${id}-g`, defs });
    add(`symbol-${cw}.svg`, { lockup: "symbol", colorway: cw, ground: groundOf(cw), aspect: round(symAspect) }, svg({ w, h: S, body, defs, label: "innerface" }));
  }

  // ② Wordmark
  for (const cw of ["ink", "inverse-white", "layer-a", "layer-b", "stamp"]) {
    const id = `if-wordmark-${cw}`, defs = [];
    const h = 100, w = h * wmAspect;
    const body = place(wm(`${id}-`, cw), cw, { x: 0, y: 0, h, id: `${id}-g`, defs, table: WORDMARK_GRADIENTS });
    add(`wordmark-${cw}.svg`, { lockup: "wordmark", colorway: cw, ground: groundOf(cw), aspect: round(wmAspect) }, svg({ w, h, body, defs, label: "innerface" }));
  }

  // ③ Combination(グラデ配色はシンボルだけをグラデにし、文字は主墨。公式横組みと同じ)。枠はインクに密着させる
  const wordColor = (cw) => (GRADIENTS[cw] ? "ink" : cw);
  const comboGap = COMBO.gapOfSymbolWidth * symAspect; // シンボルのインクの高さを 1 とした間隔
  for (const cw of symbolColorways) {
    const symW = S * symAspect;
    {
      const id = `if-combo-horizontal-${cw}`, defs = [];
      const wh = S * COMBO.wordmarkHeight, ww = wh * wmAspect, top = S * COMBO.wordmarkTop;
      const w = symW + S * comboGap + ww, h = Math.max(S, top + wh);
      const body = place(sym(`${id}-s-`, cw), cw, { x: 0, y: 0, h: S, id: `${id}-g`, defs })
        + place(wm(`${id}-w-`, wordColor(cw)), wordColor(cw), { x: symW + S * comboGap, y: top, h: wh, id: `${id}-wg`, defs });
      add(`combo-horizontal-${cw}.svg`, { lockup: "combo-horizontal", colorway: cw, ground: groundOf(cw), aspect: round(w / h), clearspace: CLEARSPACE },
        svg({ w, h, body, defs, label: "innerface", extra: ` data-clearspace="${CLEARSPACE}"` }));
    }
    {
      const id = `if-combo-stacked-${cw}`, defs = [];
      // 縦組みはシンボルの長辺を基準にする(F01 は縦の方が長い)
      const sh = S * Math.min(1, 1 / symAspect), sw = sh * symAspect;
      const wh = sh * STACK.wordmarkHeight, ww = wh * wmAspect;
      const w = Math.max(sw, ww), h = sh + sh * STACK.gap + wh;
      const body = place(sym(`${id}-s-`, cw), cw, { x: (w - sw) / 2, y: 0, h: sh, id: `${id}-g`, defs })
        + place(wm(`${id}-w-`, wordColor(cw)), wordColor(cw), { x: (w - ww) / 2, y: sh + sh * STACK.gap, h: wh, id: `${id}-wg`, defs });
      add(`combo-stacked-${cw}.svg`, { lockup: "combo-stacked", colorway: cw, ground: groundOf(cw), aspect: round(w / h), clearspace: CLEARSPACE },
        svg({ w, h, body, defs, label: "innerface", extra: ` data-clearspace="${CLEARSPACE}"` }));
    }
  }

  // ④ Micro / App Icon。小さいほど余白を詰め、同色の線を足して線の細りと開口の潰れを抑える(px 単位)。
  // symbol-micro-master.svg を置いたときは 16px と 24px でそれを描き、線の太さは原版で決めるので線を足さない
  const MICRO = [
    { name: "micro-16", size: 16, pad: 0.5, bold: microText ? 0 : 0.75, simple: true },
    { name: "micro-32", size: 32, pad: 1, bold: 0.7 },
    { name: "presence", size: 24, pad: 1, bold: microText ? 0 : 0.65, simple: true },
    { name: "app-icon-180", size: 180, pad: 34, bold: 0, ground: c["paper-50"] },
  ];
  for (const m of MICRO)
    for (const layer of ["a", "b"]) {
      const cw = `layer-${layer}`, id = `if-${m.name}-${layer}`, defs = [];
      const master = (m.simple ? micro : sym)(`${id}-`);
      const aspect = master.inkW / master.inkH;
      const inner = m.size - m.pad * 2;
      const h = aspect >= 1 ? inner / aspect : inner, w = h * aspect;
      const bg = m.ground ? `<rect width="${m.size}" height="${m.size}" fill="${m.ground}"/>` : "";
      const body = bg + place(master, cw, { x: (m.size - w) / 2, y: (m.size - h) / 2, h, id: `${id}-g`, defs, bold: m.bold, table: m.ground ? GRADIENTS : MICRO_GRADIENTS });
      add(`${m.name}-${layer}.svg`, { lockup: "micro-app", colorway: cw, ground: "light", size: m.size, padding: m.pad, opticalStroke: m.bold, master: m.simple && microText ? "symbol-micro-master.svg" : "symbol-master.svg" },
        svg({ w: m.size, h: m.size, size: m.size, body, defs, label: "innerface" }));
    }
  // favicon(白角丸タイル + 純ベクター)。PNG と ICO は main / buildOfficial が faviconRaster で同じ設計から作る
  for (const layer of ["a", "b"])
    add(`favicon-${layer}.svg`, { lockup: "micro-app", colorway: `layer-${layer}`, ground: "light", size: 32, tile: { fill: FAVICON_TILE.fill, radius: "22%", stroke: FAVICON_TILE.stroke, strokeOpacity: FAVICON_TILE.strokeOpacity, strokeWidth: 1 }, symbol: { fill: FAVICON_INK[layer], inkSize: { 16: FAVICON_INK_SIZE[16], 32: FAVICON_INK_SIZE[32] }, centeredBy: "ink box", upright: true }, opticalStroke: { 16: FAVICON_BOLD[16], 32: FAVICON_BOLD[32] }, cacheBust: "?v=5" },
      faviconSvg(layer, 32, symbolText));

  const manifest = {
    name: "innerface brand logos",
    sources: {
      symbol: "brand/masters/symbol-master.svg", wordmark: "brand/masters/wordmark-master.svg",
      ...(symbolWhiteText ? { symbolWhite: "brand/masters/symbol-white-master.svg" } : {}), ...(wordmarkWhiteText ? { wordmarkWhite: "brand/masters/wordmark-white-master.svg" } : {}),
      ...(microText ? { symbolMicro: "brand/masters/symbol-micro-master.svg" } : {}), tokens: "tokens/tokens.json",
    },
    lockups: ["symbol", "wordmark", "combo-horizontal", "combo-stacked", "micro-app"],
    // F01 は正立の 1 向きだけ。層 A と層 B は配色(と動き)で区別し、上下反転・回転はしない
    orientation: { upright: true, forbidFlip: true, forbidRotate180: true },
    colorways: {
      "layer-a": { gradient: GRADIENTS["layer-a"], offsets: OFFSETS["layer-a"], direction: "bottom-left to upper-right shoulder (t = 0.55*nx + 0.45*(1-ny) on the symbol ink box)" },
      "layer-b": { gradient: GRADIENTS["layer-b"], offsets: OFFSETS["layer-b"], direction: "top-left to bottom-right (t = 0.45*nx + 0.55*ny on the symbol ink box)" },
      "micro-layer-a": { gradient: MICRO_GRADIENTS["layer-a"], usedBy: "micro-16, micro-32, presence" },
      "micro-layer-b": { gradient: MICRO_GRADIENTS["layer-b"], usedBy: "micro-16, micro-32, presence" },
      "wordmark-layer-a": { gradient: WORDMARK_GRADIENTS["layer-a"], usedBy: "wordmark-layer-a" },
      "wordmark-layer-b": { gradient: WORDMARK_GRADIENTS["layer-b"], usedBy: "wordmark-layer-b" },
      "mono-ink": { solid: SOLIDS["mono-ink"] },
      ink: { solid: SOLIDS.ink },
      "inverse-white": { solid: SOLIDS["inverse-white"] },
      stamp: { solid: SOLIDS.stamp },
    },
    grounds: GROUND,
    geometry: {
      symbolInkBox: sym("x").inkBox,
      clearspace: { ratio: CLEARSPACE, basis: "symbol ink height" },
      comboHorizontal: { gap: COMBO.gapOfSymbolWidth, gapBasis: "symbol ink width", wordmarkHeight: round(COMBO.wordmarkHeight), wordmarkTop: round(COMBO.wordmarkTop), basis: "symbol ink height" },
      comboStacked: { gap: round(STACK.gap), wordmarkHeight: round(STACK.wordmarkHeight), basis: "symbol ink longest side" },
      minimumSize: { symbol: "24px", wordmark: "16px", comboHorizontal: "20px", comboStacked: "72px width" },
    },
    files: entries,
  };
  return { files, manifest };
}

// ---------- アイコン 18 点(16 グリッド・安全余白 1px・整数ピクセルのみ) ----------
// 1 点 = 16 行 × 16 字のビットマップ(# = 塗り)。ラベルを読まずに 16px で意味がわかる、誰でも知っている形(鍵・ベル・マイク・吹き出しなど)を使う。
// グリッチは、形の外周の 1 行を横へ 1px ずらすことと段差の輪郭だけで出す。形の中を横切る白いスリットは入れない(16px で形が割れて読めなくなる)。
// 曲線・線幅・丸い線端は使わない。粒は右端の 15 列に置かない(未読バッジや描画崩れに見える)。○ ◐ ● はずれも欠けも入れない。
// 塗りは 1 点あたり 60〜120px 前後にそろえる(○ ◐ ● の段階と、軽く見せたい自動検知 OFF は除く)。
// label は <title> と UI に出す名前。内部の用語は note に書き、manifest.json にだけ残す

// 行ごとの連続区間を 1 本の <path> にまとめる(座標はすべて整数)
const pixels = (name, rows) => {
  if (rows.length !== 16 || rows.some((r) => !/^[#.]{16}$/.test(r))) throw new Error(`${name}: 16×16 のビットマップではありません`);
  let d = "";
  rows.forEach((r, y) => r.replace(/#+/g, (run, x) => (d += `M${x} ${y}h${run.length}v1h-${run.length}z`)));
  return `<path d="${d}"/>`;
};

// [name, label, body, note]
export const ICONS = [
  // 挙げた手(✋)。中指を頂点に段差で高さを変えた指 4 本と、1px 離した親指。掌は切らず、左右上の斜めの点で手を振る合図を示す。手首の 1 行が右へ 1px ずれる
  ["signal-hand", "手動合図", "いま、少し手伝ってほしい", [
    "................",
    ".#.....##.....#.",
    "..#.##.##.##.#..",
    "....##.##.##....",
    "....##.##.##.##.",
    "....##.##.##.##.",
    "....##.##.##.##.",
    ".##.##.##.##.##.",
    ".##.###########.",
    "..#############.",
    "...############.",
    "...###########..",
    "....#########...",
    "......#######...",
    "................",
    "................"]],
  // AI のきらめき(✦)を中まで塗りきり、右上に 2×2 の小さな粒を添える(+ には見せない)。腕の下の 1 行が右へ 1px ずれる
  ["auto-detect-on", "自動検知 ON", null, [
    "................",
    ".......#....##..",
    "......###...##..",
    "......###.......",
    ".....#####......",
    "...#########....",
    ".#############..",
    "..#############.",
    "...#########....",
    ".....#####......",
    "......###.......",
    "......###.......",
    ".......#........",
    "................",
    "................",
    "................"]],
  // ON と同じ位置・外形のきらめきを 2px の壁の中空にし(✧)、下に休止の横棒を置く。斜線は使わない(斜線は受信ミュート専用)
  ["auto-detect-off", "自動検知 OFF", null, [
    "................",
    ".......#........",
    "......###.......",
    "......###.......",
    ".....##.##......",
    "...###...###....",
    ".####.....####..",
    "..####.....####.",
    "...###...###....",
    ".....##.##......",
    "......###.......",
    "......###.......",
    ".......#........",
    "................",
    "....########....",
    "................"]],
  // 人の胸像と、右下の在席の丸(👤●)。丸のまわりは 1px 抜いて肩から離す。目は使わない(監視に見える)。肩の 1 行が右へ 1px ずれる
  ["presence-live", "在席表示", "相手の閲覧・在席状態", [
    "................",
    "......###.......",
    ".....#####......",
    ".....#####......",
    ".....#####......",
    "......###.......",
    "................",
    ".....#######....",
    "...#########....",
    "..#######.......",
    "..#######..###..",
    "..#######.#####.",
    "..#######.#####.",
    "..#######.#####.",
    "...........###..",
    "................"]],
  // 段差アーチの南京錠と鍵穴。胴の底の 1 行が右へ 1px ずれる
  ["access-login", "ログイン必須", "鍵付きのアクセス境界", [
    "................",
    ".....######.....",
    "....##....##....",
    "....##....##....",
    "....##....##....",
    "....##....##....",
    "..############..",
    "..############..",
    "..#####..#####..",
    "..#####..#####..",
    "..#####..#####..",
    "..############..",
    "..############..",
    "...############.",
    "................",
    "................"]],
  // 45° に傾いた 2 つの環(🔗)。右上の環が前を通り、左下の環はその下で 1px 切れて、2 つの環に読める。左下の環の下端が右へ 1px ずれる
  ["access-link-guest", "リンク限定", "ゲスト向けのアクセス境界", [
    "................",
    "..........#####.",
    ".........###.##.",
    "........###..##.",
    ".......###...##.",
    ".......##...###.",
    ".......##..###..",
    "....##.##.###...",
    "...###.#####....",
    "..###...........",
    ".###...##.......",
    ".##...###.......",
    ".##..###........",
    ".##.###.........",
    "..#####.........",
    "................"]],
  // 通知のベル(🔕)を、左上→右下の 2px の階段の斜線が断つ。斜線の両側は 1px 抜き、ベルの右のドームと縁は残す。つまみが右へ 1px ずれる
  ["mute-receive", "受信ミュート", null, [
    "................",
    "........##......",
    ".....######.....",
    ".#..########....",
    ".##.########....",
    "..##.#######....",
    "...##.######....",
    "....##.######...",
    "..##.##.######..",
    ".####.##.######.",
    ".#####.##.#####.",
    "........##......",
    "......##.##.....",
    ".......##.##....",
    "...........##...",
    "................"]],
  // 履歴の時計。段差の円は左下が開き、9 時の端に下向きの大きな矢じり(反時計回り)。中に L 字の針。底の 1 行が右へ 1px ずれる
  ["history-float", "履歴・メモ", null, [
    "................",
    ".....######.....",
    "...##########...",
    "..####....####..",
    "..##........##..",
    "..##...##....##.",
    ".#####.##....##.",
    "..###..##....##.",
    "...#...#####.##.",
    "........####.##.",
    ".............##.",
    "..##.........##.",
    "..####....####..",
    "....##########..",
    ".....######.....",
    "................"]],
  // 塗りの段差の八角形(停止標識の外形)を、左右に 2px の壁を残して 2px の横帯で抜く(⛔)。○ ◐ ● の円とは、八角形の直線の辺と帯で見分ける。下の斜辺の 1 行が右へ 1px ずれる
  ["revoke-stop", "共有を止める", "長押しによる即時停止", [
    "................",
    "................",
    "....########....",
    "...##########...",
    "..############..",
    "..############..",
    "..############..",
    "..##........##..",
    "..##........##..",
    "..############..",
    "..############..",
    "..############..",
    "....##########..",
    "....########....",
    "................",
    "................"]],
  // 開示 3 段階(○ ◐ ●)は同じ左右対称の段差の円で、ずれも欠けも入れない。○ は 2px の中空の環
  ["disclosure-none", "渡さない（○）", null, [
    "................",
    ".....######.....",
    "...##########...",
    "..####....####..",
    "..##........##..",
    ".##..........##.",
    ".##..........##.",
    ".##..........##.",
    ".##..........##.",
    ".##..........##.",
    ".##..........##.",
    "..##........##..",
    "..####....####..",
    "...##########...",
    ".....######.....",
    "................"]],
  // 左半分が塗り、右半分が中空
  ["disclosure-ai", "AI にだけ渡す（◐）", null, [
    "................",
    ".....######.....",
    "...##########...",
    "..######..####..",
    "..######....##..",
    ".#######.....##.",
    ".#######.....##.",
    ".#######.....##.",
    ".#######.....##.",
    ".#######.....##.",
    ".#######.....##.",
    "..######....##..",
    "..######..####..",
    "...##########...",
    ".....######.....",
    "................"]],
  // 充実した円
  ["disclosure-all", "全部伝える（●）", null, [
    "................",
    ".....######.....",
    "...##########...",
    "..############..",
    "..############..",
    ".##############.",
    ".##############.",
    ".##############.",
    ".##############.",
    ".##############.",
    ".##############.",
    "..############..",
    "..############..",
    "...##########...",
    ".....######.....",
    "................"]],
  // 立てたマイク(🎤)。カプセルの頭、U 字の受け、短い軸と台座。台座が右へ 1px ずれる
  ["voice-memo", "音声メモ", null, [
    "................",
    "......####......",
    ".....######.....",
    ".....######.....",
    ".....######.....",
    ".....######.....",
    "..##.######.##..",
    "..##.######.##..",
    "..##..####..##..",
    "...##......##...",
    "....########....",
    ".......##.......",
    ".......##.......",
    "......######....",
    "................",
    "................"]],
  // 5×5 のファインダー 3 つと、2×2 の塊のデータ
  ["qr-share", "QR 共有", null, [
    "................",
    ".#####.##.#####.",
    ".#...#.##.#...#.",
    ".#.#.#....#.#.#.",
    ".#...#.##.#...#.",
    ".#####.##.#####.",
    "................",
    ".##....##.##.##.",
    ".##....##.##.##.",
    "................",
    ".#####.#####.##.",
    ".#...#.#####.##.",
    ".#.#.#..........",
    ".#...#.##....##.",
    ".#####.##....##.",
    "................"]],
  // 欠けのないハートを、両端の指先が上を向いた掌が下から受ける。ハートと掌の間は 1px 空ける。掌の 1 行が右へ 1px ずれる
  ["care-preset", "配慮の希望", null, [
    "................",
    ".....##..##.....",
    "....########....",
    "....########....",
    "....########....",
    ".....######.....",
    "......####......",
    ".......##.......",
    "................",
    "..#..........#..",
    "..##........##..",
    "..############..",
    "....##########..",
    "....########....",
    "................",
    "................"]],
  // チャットの吹き出し(💬)1 つ。左下へ向かう尾と、中に抜いた 3 つの点。下端の 1 行が右へ 1px ずれる
  ["between-space", "あいだ空間", "2 人の中間画面", [
    "................",
    "................",
    "..############..",
    ".##############.",
    ".##############.",
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##############.",
    ".##############.",
    ".##############.",
    "...############.",
    "..###...........",
    "..##............",
    "..#.............",
    "................",
    "................"]],
  // 鍵(🔑)。2×2 の穴の開いた 6×6 の持ち手、2px の軸、長さの違う 2 本の歯。南京錠(ログイン必須)とは別の形。持ち手の上端が右へ 1px ずれる
  ["encrypt-vault", "暗号化して保管", "層 A パーソナル DB", [
    "................",
    "................",
    "................",
    "................",
    "................",
    "...####.........",
    ".######.........",
    ".##..##########.",
    ".##..##########.",
    ".######...##.##.",
    "..####....##.##.",
    "..........##.##.",
    ".............##.",
    "................",
    "................",
    "................"]],
  // 四隅まで届く 3px 幅の階段の ×。交点は塗りきる。左上の腕の 1 行が左へ 1px ずれる
  ["soft-close", "閉じる", null, [
    "................",
    ".#............#.",
    ".###........###.",
    ".###......###...",
    "...###....###...",
    "....###..###....",
    ".....######.....",
    "......####......",
    "......####......",
    ".....######.....",
    "....###..###....",
    "...###....###...",
    "..###......###..",
    ".###........###.",
    ".#............#.",
    "................"]],
].map(([name, label, note, rows]) => [name, label, pixels(name, rows), note]);

const ICON_ATTRS = `fill="currentColor" shape-rendering="crispEdges"`;

export function buildIcons() {
  const files = {};
  for (const [name, , body] of ICONS)
    files[`${name}.svg`] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" ${ICON_ATTRS} aria-hidden="true">${body}</svg>\n`;
  // 18 点をまとめたスプライト。<svg><use href="sprite.svg#if-icon-mute-receive"/></svg> で使う
  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true">\n${ICONS.map(([name, label, body]) =>
    `<symbol id="if-icon-${name}" viewBox="0 0 16 16" shape-rendering="crispEdges"><title>${label}</title><g fill="currentColor">${body}</g></symbol>`).join("\n")}\n</svg>\n`;
  const manifest = {
    name: "innerface icon pack",
    style: "pixel-glitch", grid: 16, safePadding: 1, sizes: [16, 32],
    scalingNote: "16px (1:1) and 32px (2:1) preserve crisp integer pixel steps across DPR 1/2/3; avoid non-integer 20px/24px scaling",
    motifs: [
      "integer 16x16 pixel grid with subtle 1px horizontal row-shifts and stepped pixel contours — keeping silhouettes intact without slicing across metaphors",
      "universal metaphors readable at 16px without a label (key, padlock, bell with slash, microphone, chat bubble, clock, chain link, hand)",
      "no white slits across the shape; the diagonal slash is reserved for mute-receive",
      "3-step disclosure on one clean symmetric stepped circle: hollow / left half / full",
    ],
    sprite: "sprite.svg",
    icons: ICONS.map(([name, label, , note]) => ({ name, file: `${name}.svg`, symbol: `if-icon-${name}`, label, ...(note ? { note } : {}) })),
  };
  return { files, manifest, sprite };
}

// ---------- 公式粒状原版(assets/ の symbolmark*.svg・logotypo*.svg)からの PNG 一式 ----------
// 原版は Illustrator 書き出しの PNG 埋め込みでも、<image> のない純ベクターでもよい(build-pixel-icons.mjs の rasterSvg)。
// 縮小は build-pixel-icons.mjs と同じ面積平均。シンボル由来の PNG は、層 A なら assets/generated/ の同名 PNG と同じバイト列になる
export async function buildOfficial(dir = ASSETS) {
  const files = {}, entries = [];
  for (const [layer, sym, yoko, tate] of [
    ["a", "symbolmark-b.svg", "logotypo-yoko-b.svg", "logotypo-b.svg"],
    ["b", "symbolmark.svg", "logotypo-yoko.svg", "logotypo.svg"],
  ]) {
    const text = (f) => readFile(new URL(f, dir), "utf8");
    const symbol = await officialSymbol(await text(sym), sym);
    // favicon だけは粒状原版を縮めず、純ベクターの白角丸タイル(favicon-{a,b}.svg と同じ設計)から作る。16px でも 3 室と輪郭が潰れない
    const fav = await faviconRaster(layer);
    const yokoPng = await officialYoko(await text(yoko));
    const set = {
      [`symbolmark-${layer}.png`]: [await png(boxResize(symbol, 400, 400), 400, 400), "symbol", 400],
      [`favicon-16-${layer}.png`]: [fav.png16, "micro-app", 16],
      [`favicon-32-${layer}.png`]: [fav.png32, "micro-app", 32],
      [`favicon-${layer}.ico`]: [fav.ico, "micro-app", 32],
      [`apple-touch-icon-${layer}.png`]: [await png(boxResize(symbol, 136, 136, { bg: PAPER }), 136, 136, 180, PAPER), "micro-app", 180],
      [`social-icon-512-${layer}.png`]: [await png(boxResize(symbol, 384, 384, { bg: WHITE }), 384, 384, 512, WHITE), "micro-app", 512],
      [`logotypo-yoko-${layer}.png`]: [yokoPng, "combo-horizontal", (await sharp(yokoPng).metadata()).width],
      [`logotypo-${layer}.png`]: [await officialTate(await text(tate)), "combo-stacked", 400],
    };
    for (const [file, [buf, lockup, size]] of Object.entries(set)) {
      files[file] = buf;
      if (file.startsWith("favicon")) {
        entries.push({ file: `logos/${file}`, lockup, colorway: `layer-${layer}`, ground: "light", size, source: `logos/favicon-${layer}.svg` });
        continue;
      }
      const source = `assets/${file.startsWith("logotypo-yoko") ? yoko : file.startsWith("logotypo") ? tate : sym}`;
      entries.push({ file: `logos/${file}`, lockup, colorway: `official-layer-${layer}`, ground: "light", size, source });
    }
  }
  return { files, entries };
}

// 純ベクター原版のインクの外接矩形を確かめる(ずれていれば警告だけ出して続ける)。
// data-ink-box を宣言した原版(F01 の 256×256 の画布)は、宣言した矩形と描いたインクの矩形の差を、宣言のない原版は viewBox との余白を見る
async function checkMasters() {
  for (const [name, text] of [["symbol-master.svg", symbolText], ["symbol-white-master.svg", symbolWhiteText], ["wordmark-master.svg", wordmarkText], ["wordmark-white-master.svg", wordmarkWhiteText], ["symbol-micro-master.svg", microText]]) {
    if (!text) continue;
    const ink = text.replace(/currentColor/g, "#000");
    const { viewBox: [vx, vy, vw, vh], inkBox } = parseMaster(text, name, "x");
    const scale = 800 / Math.max(vw, vh), r = await rasterSvg(ink, scale);
    if (!/data-ink-box=/.test(text)) { warnLoose(r, name); continue; }
    const b = inkBox_(r, name), tol = Math.max(vw, vh) * 0.01;
    const drawn = [vx + b.x0 / scale, vy + b.y0 / scale, vx + (b.x1 + 1) / scale, vy + (b.y1 + 1) / scale];
    if (drawn.some((v, i) => Math.abs(v - inkBox[i]) > tol))
      console.warn(`警告 ${name}: data-ink-box(${inkBox.join(" ")})と描いたインクの外接矩形(${drawn.map((v) => v.toFixed(2)).join(" ")})が viewBox の 1% を超えてずれています`);
  }
}
const inkBox_ = (r, name) => { const b = inkBoxOf(r); if (!b) throw new Error(`${name}: 何も描かれていません`); return b; };

// ---------- 生きたブランドガイド(brand/guide-template.html → brand/index.html。file:// 直開きで fetch なしに動く) ----------

const ICON_GROUPS = {
  signal: ["signal-hand", "auto-detect-on", "auto-detect-off", "presence-live", "between-space", "care-preset"],
  boundary: ["access-login", "access-link-guest", "mute-receive", "revoke-stop", "disclosure-none", "disclosure-ai", "disclosure-all", "encrypt-vault"],
  tool: ["history-float", "voice-memo", "qr-share", "soft-close"],
};
const FAMILIES = [["地と墨", /^(paper|white|ink)-?/], ["エメラルド", /^emerald-/], ["ローズ", /^rose-/], ["コバルト", /^cobalt-/], ["ゴールド", /^gold-/]];
// ガイドが表示とダウンロードに使う公式ラスター
const GUIDE_PNGS = ["logotypo-yoko", "logotypo", "favicon-16", "favicon-32", "apple-touch-icon"].flatMap((n) => [`${n}-a.png`, `${n}-b.png`]);
const LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

// WCAG 2.1 の相対輝度(tests/tokens.test.mjs と同じ式)
const luminance = (hex) => {
  const [r, g, b] = hex.match(/[0-9a-f]{2}/gi).map((h) => {
    const v = parseInt(h, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return round((hi + 0.05) / (lo + 0.05)); };
const stripCss = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n{2,}/g, "\n").trim();

// 置換はちょうど 1 か所。泡網目の本体や型紙が変わったら黙って壊れずに止まる
function swapOnce(text, pattern, replacement, what) {
  const hits = text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"))?.length ?? 0;
  if (hits !== 1) throw new Error(`${what}: 置換箇所が ${hits} 件あります(1 件のはず)`);
  return text.replace(pattern, typeof replacement === "string" ? () => replacement : replacement);
}

function colorData() {
  const paper = c["paper-50"], white = c.white;
  const primitive = Object.entries(tokens.primitive.color).filter(([k]) => !k.startsWith("$"))
    .map(([name, t]) => ({ name, hex: t.$value, desc: t.$description ?? "", onPaper: contrast(t.$value, paper), whiteOn: contrast(white, t.$value) }));
  const families = FAMILIES.map(([label, re]) => ({ label, colors: primitive.filter((p) => re.test(p.name)) }));
  if (families.flatMap((f) => f.colors).length !== primitive.length) throw new Error("色の family に入らない Primitive があります");
  const raw = (l, k) => (tokens.semantic[l][k] ?? tokens.semantic.a[k]).$value;
  const semantic = {};
  for (const l of ["a", "b"]) {
    const vals = semanticOf(tokens, l);
    semantic[l] = Object.entries(vals).map(([name, value]) => ({
      name, value,
      ref: String(raw(l, name)).replace(/^\{primitive\.color\.(.+)\}$/, "primitive $1"),
      override: l === "b" && name in tokens.semantic.b,
      pairs: tokens.contrast.pairs.filter((p) => p.layer === l && (p.fg === name || p.bg === name))
        .map((p) => ({ label: `${p.fg} on ${p.bg}`, ratio: contrast(vals[p.fg], vals[p.bg]) })),
    }));
  }
  return { families, semantic };
}

export async function buildGuide(logos, icons) {
  const read = (p) => readFile(new URL(p, root), "utf8");
  const font = async (family, file, weight = "400 700") => `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:block;`
    + `src:url(data:font/woff2;base64,${(await readFile(new URL(`assets/fonts/${file}`, root))).toString("base64")}) format("woff2");unicode-range:${LATIN}}`;
  // 行コメントは外す(slides 用のグローバル名の説明に大文字のブランド名が入るため)
  let foamJs = (await read("src/foam/pixel-foam-core.js")).replace(/^[ \t]*\/\/.*\n/gm, "");
  // 印刷基準(ZOOM 1.15)を試せるよう、埋め込むときだけ ZOOM を差し替え可能にする。本体は slides と共有なので変えない
  foamJs = swapOnce(foamJs, /^const ZOOM = ([\d.]+);$/m, (all, z) => `let ZOOM = ${z};`, "pixel-foam-core.js の ZOOM");
  foamJs = swapOnce(foamJs, /^export \{([^}]*)\};?[ \t]*$/m, (all, names) => `globalThis.ifPixelFoam = {${names}, setZoom: (z) => { ZOOM = z; } };`, "pixel-foam-core.js の export");
  if (/^\s*export\b/m.test(foamJs)) throw new Error("pixel-foam-core.js の export は末尾の 1 行だけにしてください");

  const group = Object.fromEntries(Object.entries(ICON_GROUPS).flatMap(([g, names]) => names.map((n) => [n, g])));
  const data = {
    logos: Object.fromEntries(Object.entries(logos.files).filter(([f]) => f.endsWith(".svg"))),
    png: Object.fromEntries(GUIDE_PNGS.map((f) => {
      if (!logos.files[f]) throw new Error(`${f} がありません`);
      return [f, logos.files[f].toString("base64")];
    })),
    official: { a: await read("assets/symbolmark-b.svg"), b: await read("assets/symbolmark.svg") },
    icons: ICONS.map(([name, label]) => {
      if (!group[name]) throw new Error(`${name} の分類がありません(ICON_GROUPS)`);
      return { name, label, group: group[name], svg: icons.files[`${name}.svg`] };
    }),
    iconSprite: icons.sprite,
    geometry: logos.manifest.geometry,
    colors: colorData(),
    // brand.md は禁止語そのもの(大文字のブランド名・禁止 CSS)を説明に含むので、base64 で埋めて本文の字面に出さない
    brandMd: (await readFile(new URL("brand.md", root))).toString("base64"),
  };
  let html = await read("brand/guide-template.html");
  const slots = {
    // Newsreader は opsz・wght の可変軸を残した Latin サブセット(ワードマークは opsz 36・明るい地 wght 500・暗い地 wght 470)
    FONTS: (await font("Newsreader", "newsreader-latin-opsz-wght.woff2", "200 800")) + "\n" + (await font("Space Grotesk", "space-grotesk-latin-wght.woff2")),
    TOKENS_CSS: stripCss(buildCss(tokens)),
    FOAM_CSS: stripCss(await read("src/styles/foam.css")),
    // 部品の実スタイル(Configurator の実寸見本用)。@import の tokens.css と foam.css は上の 2 つで入れてある
    DS_CSS: stripCss((await read("src/styles/design-system.css")).replace(/^@import[^\n]*\n/gm, "")),
    FOAM_JS: foamJs.trim(),
    DATA: JSON.stringify(data).replace(/</g, "\\u003c"),
  };
  for (const [k, v] of Object.entries(slots)) html = swapOnce(html, new RegExp(`/\\*@${k}@\\*/`), v, `guide-template.html の ${k}`);
  return html;
}

const json = (v) => JSON.stringify(v, null, 2) + "\n";

async function main() {
  await checkMasters();
  const logos = buildLogos(symbolText, wordmarkText, microText, { symbolWhiteText, wordmarkWhiteText });
  const official = await buildOfficial();
  Object.assign(logos.files, official.files);
  logos.manifest.files.push(...official.entries);
  logos.manifest.colorways["official-layer-a"] = { source: "assets/symbolmark-b.svg", note: "公式粒状原版(青×黄、PNG 埋め込みか純ベクター)。ラスターのみ" };
  logos.manifest.colorways["official-layer-b"] = { source: "assets/symbolmark.svg", note: "公式粒状原版(エメラルド×ローズ、PNG 埋め込みか純ベクター)。ラスターのみ" };
  const icons = buildIcons();
  const logoDir = new URL("generated/logos/", OUT), iconDir = new URL("icons/", OUT);
  // 名前を変えた古い生成物が残らないよう、どちらも空にしてから書き出す(brand/icons/ は生成物だけの置き場)
  for (const d of [logoDir, iconDir]) {
    await rm(d, { recursive: true, force: true });
    await mkdir(d, { recursive: true });
  }
  for (const [f, s] of Object.entries(logos.files)) await writeFile(new URL(f, logoDir), s);
  await writeFile(new URL("generated/manifest.json", OUT), json(logos.manifest));
  for (const [f, s] of Object.entries(icons.files)) await writeFile(new URL(f, iconDir), s);
  await writeFile(new URL("manifest.json", iconDir), json(icons.manifest));
  await writeFile(new URL("icons/sprite.svg", OUT), icons.sprite);
  const guide = await buildGuide(logos, icons);
  await writeFile(new URL("index.html", OUT), guide);
  // プレビュー一式(index.html と brand.md)は BRAND_PREVIEW_OUT で置き場を指定したときだけ書く(リポの外へ黙って書かない)
  if (process.env.BRAND_PREVIEW_OUT) {
    const dir = pathToFileURL(`${process.env.BRAND_PREVIEW_OUT}/`);
    await mkdir(dir, { recursive: true });
    await writeFile(new URL("index.html", dir), guide);
    await writeFile(new URL("brand.md", dir), await readFile(new URL("brand.md", root)));
    console.log(`preview: ${process.env.BRAND_PREVIEW_OUT}`);
  }
  console.log(`logos: ${Object.keys(logos.files).length} (official raster ${official.entries.length}) / icons: ${Object.keys(icons.files).length} + sprite / guide: brand/index.html ${(guide.length / 1024).toFixed(0)} KB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
