// brand/ の生成物の再現性と、原版を差し替えたときの色の正規化を確かめる
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, mkdtemp, rm, writeFile, copyFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildLogos, buildOfficial } from "../scripts/build-brand-system.mjs";

const hashes = async (dir) => Object.fromEntries(await Promise.all((await readdir(dir, { recursive: true, withFileTypes: true }))
  .filter((e) => e.isFile()).map(async (e) => {
    const p = join(e.parentPath, e.name);
    return [p.slice(dir.length), createHash("sha256").update(await readFile(p)).digest("hex")];
  })));

test("build:brand は作り直しても同じ内容になる", async () => {
  const out = await mkdtemp(join(tmpdir(), "if-brand-"));
  try {
    execFileSync(process.execPath, ["scripts/build-brand-system.mjs"], { env: { ...process.env, BRAND_OUT: out, BRAND_PREVIEW_OUT: "" }, stdio: "ignore" });
    for (const d of ["generated", "icons"]) assert.deepEqual(await hashes(join(out, d)), await hashes(join("brand", d)), d);
    assert.ok((await readFile(join(out, "index.html"))).equals(await readFile("brand/index.html")), "index.html");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

// Illustrator 書き出し風: <style> のクラス・fill 未指定(既定の黒)・style 属性・fill="none"・グラデ参照・stroke だけの要素
const FIXTURE = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
<defs><style>.cls-1{fill:#ff00ff;}</style><linearGradient id="g1"><stop offset="0" stop-color="#00ff00"/></linearGradient></defs>
<path class="cls-1" d="M0 0h50v50z"/><path d="M60 0h20v20z"/><rect style="fill:#123456;opacity:.9" x="100" width="10" height="10"/>
<clipPath id="uuid-1"><rect width="200" height="100"/></clipPath>
<g fill="url(#g1)" clip-path="url(#uuid-1)"><circle cx="150" cy="50" r="10"/></g><path fill="none" stroke="#abcdef" stroke-width="4" d="M0 90h200"/></svg>`;

test("差し替えた原版の色指定はすべて配色の塗りに置き換わる", () => {
  const { files } = buildLogos(FIXTURE, FIXTURE);
  const ink = files["symbol-mono-ink.svg"];
  for (const stray of ["#ff00ff", "#00ff00", "#123456", "#abcdef", "cls-1", "class="]) assert.ok(!ink.includes(stray), stray);
  assert.equal(ink.match(/fill="#141413"/g).length, 4);
  assert.match(ink, /stroke="#141413" stroke-width="4"/);
  assert.match(ink, /opacity:\.9/);
  assert.match(files["symbol-layer-a.svg"], /fill="url\(#if-symbol-layer-a-g\)"/);
  // id と参照に同じ接頭辞が付く(u で始まる id も)
  const clip = ink.match(/<clipPath id="([^"]+)"/)[1];
  assert.ok(clip.endsWith("uuid-1") && clip !== "uuid-1", clip);
  assert.ok(ink.includes(`clip-path="url(#${clip})"`));
  // 1 ファイルの中で id が重ならない(HTML へ並べて埋め込んでも配色が混ざらない)
  for (const [name, s] of Object.entries(files)) {
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, name);
  }
});

test("原版を差し替えると brand/index.html のロゴも作り直される", async () => {
  const masters = await mkdtemp(join(tmpdir(), "if-masters-")), out = await mkdtemp(join(tmpdir(), "if-brand-"));
  try {
    for (const f of ["symbol-master.svg", "wordmark-master.svg"]) await writeFile(join(masters, f), FIXTURE);
    execFileSync(process.execPath, ["scripts/build-brand-system.mjs"], { env: { ...process.env, BRAND_OUT: out, BRAND_MASTERS: masters, BRAND_PREVIEW_OUT: "" }, stdio: "ignore" });
    const html = await readFile(join(out, "index.html"), "utf8");
    // ガイドに埋めたロゴは、差し替えた原版から作った生成物と同じ文字列
    const swapped = await readFile(join(out, "generated/logos/symbol-mono-ink.svg"), "utf8");
    assert.ok(html.includes(JSON.stringify(swapped).slice(1, -1).replace(/</g, "\\u003c")));
    assert.ok(!html.includes(JSON.stringify(await readFile("brand/generated/logos/symbol-mono-ink.svg", "utf8")).slice(1, -1).replace(/</g, "\\u003c")));
  } finally {
    await rm(masters, { recursive: true, force: true });
    await rm(out, { recursive: true, force: true });
  }
});

test("公式原版を純ベクター(<image> なし)の SVG に差し替えても公式ラスターを作れる", async () => {
  const dir = await mkdtemp(join(tmpdir(), "if-assets-"));
  try {
    for (const f of ["symbolmark.svg", "logotypo-yoko.svg", "logotypo.svg"]) await copyFile(join("assets", f), join(dir, f));
    // 層 A(青×黄ファイル群 *-b.svg)の 3 枚を純ベクターに。シンボルは brand/masters の原版、横組みと縦組みはシンボルとワードマークを並べた手描き相当
    const symbol = (await readFile("brand/masters/symbol-master.svg", "utf8")).replace(/currentColor/g, "#165DFF");
    const inner = symbol.slice(symbol.indexOf(">", symbol.indexOf("<svg")) + 1, symbol.lastIndexOf("</svg>"));
    await writeFile(join(dir, "symbolmark-b.svg"), symbol);
    // F01 は 256 の画布でインクは x = 25.0〜231.0 なので、横組みのインクの左端は 100 + 25 × 1.6 = 140
    await writeFile(join(dir, "logotypo-yoko-b.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2500 500"><g transform="translate(100 40) scale(1.6)">${inner}</g><rect x="640" y="120" width="1700" height="300" fill="#141413"/></svg>`);
    await writeFile(join(dir, "logotypo-b.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><g transform="translate(150 20) scale(0.6)">${inner}</g><rect x="60" y="600" width="680" height="160" fill="#141413"/></svg>`);
    const { files } = await buildOfficial(pathToFileURL(`${dir}/`));
    assert.equal(Object.keys(files).length, 16);
    const meta = async (f) => (await import("sharp")).default(files[f]).metadata();
    assert.deepEqual([(await meta("symbolmark-a.png")).width, (await meta("favicon-16-a.png")).width, (await meta("logotypo-a.png")).width], [400, 16, 400]);
    // 横組みは左右をインクの外接矩形(x=140..2339)で詰めて高さ 200px にする
    const yoko = await meta("logotypo-yoko-a.png");
    assert.equal(yoko.height, 200);
    assert.ok(Math.abs(yoko.width - Math.ceil(((2340 - 140 + 8) * 200) / 500)) <= 2, String(yoko.width));
    // 純ベクターのシンボルからの PNG は、PNG 埋め込みの原版から作ったもの(層 B は差し替えていない)と別物になる
    assert.ok(!files["symbolmark-a.png"].equals(files["symbolmark-b.png"]));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("ラスター画像や文字のままの原版は止める", () => {
  assert.throws(() => buildLogos('<svg viewBox="0 0 10 10"><image href="a.png"/></svg>', FIXTURE), /image/);
  assert.throws(() => buildLogos(FIXTURE, '<svg viewBox="0 0 10 10"><text>innerface</text></svg>'), /text/);
});

test("ガイドに実寸 Configurator・すりガラス標本・Do / Don't 4 組・泡プレビューがある", async () => {
  const html = await readFile("brand/index.html", "utf8");
  for (const m of ['href="#configurator"', 'href="#dodont"', 'id="cfg-stage"', 'data-seg="cfg-layer"', 'id="cfg-zoom"', 'id="cfg-focus"', 'id="cfg-reduce"', 'id="cfg-play-all"',
    'class="if-seg cfg-seg"', 'data-seg="cfg-foam-mode"', 'id="cfg-foam-readout"', 'class="if-frosted-glass frost__bar"', "例 4　3D CG とカメラ制御"]) assert.ok(html.includes(m), m);
  assert.equal(html.match(/<div class="dd">/g)?.length, 4);
  assert.equal(html.match(/class="mark-ok">Do</g)?.length, 4);
  // 部品の実スタイルとトークンを埋め込んでいる(すりガラス・AI-Tag・4 段階モーション)
  for (const m of [".if-frosted-glass {", ".if-ai-tag {", "--if-motion-duration-very-long: 1200ms", '.if-layer-b, [data-layer="b"], [data-if-layer="b"] {']) assert.ok(html.includes(m), m);
  assert.ok(!html.includes("@import"), "@import は埋め込まない");
});

test("favicon は地色 #F6F6F5 の角丸タイル + 層の主色の単色シンボル(正立)の純ベクターで、PNG・ICO・assets/generated も同じ設計から作る", async () => {
  const sharp = (await import("sharp")).default;
  const manifest = JSON.parse(await readFile("brand/generated/manifest.json", "utf8"));
  const files = new Set(manifest.files.map((f) => f.file));
  const tile = "#F6F6F5";
  for (const [l, ink] of [["a", "#1148C8"], ["b", "#0F7356"]]) {
    for (const f of [`favicon-${l}.svg`, `favicon-16-${l}.png`, `favicon-32-${l}.png`, `favicon-${l}.ico`]) assert.ok(files.has(`logos/${f}`), `manifest: ${f}`);
    const svg = await readFile(`brand/generated/logos/favicon-${l}.svg`, "utf8");
    // 公式パック v4 の favicon-{a,b}.svg と同じ: 角丸 22%(32px で rx=7)のタイル・内側の主墨 0.12 の 1px 極細枠・層の主色の単色・
    // インクの外接矩形の中心をタイルの中心に、インクの高さ 23.0px(パックは translate(2.291 2.278) scale(0.10710)・線 6.536)。ラスターの埋め込みなし
    assert.ok(svg.includes(`<rect width="32" height="32" rx="7" fill="${tile}"/><rect x="0.5" y="0.5" width="31" height="31" rx="6.5" fill="none" stroke="#141413" stroke-opacity="0.12" stroke-width="1"/>`), `tile ${l}`);
    const [tx, ty, k] = svg.match(/<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">/).slice(1).map(Number);
    assert.ok(Math.abs(tx - 2.291) < 0.01 && Math.abs(ty - 2.278) < 0.01 && Math.abs(k - 0.10710) < 0.0002, `配置 ${l}: ${tx} ${ty} ${k}`);
    assert.ok(Math.abs(Number(svg.match(/stroke-width="(6\.\d+)"/)[1]) - 6.536) < 0.01 && svg.includes('stroke-linejoin="round" stroke-linecap="round"'), `光学的な太らせ ${l}`);
    assert.ok(svg.includes(`fill="${ink}"`) && !svg.includes('fill="#FFFFFF"') && !svg.includes("<image"), `symbol ${l}`);
    assert.ok(!/rotate|scale\([\d.]+ -[\d.]+\)/.test(svg), "回転・上下反転しない");
    for (const size of [16, 32]) {
      const { data, info } = await sharp(await readFile(`brand/generated/logos/favicon-${size}-${l}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height], [size, size]);
      assert.equal(data[3], 0, `角丸の外は透明 ${size}-${l}`);
      const px = (x, y) => [...data.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];
      const hex = "#" + px(1, size / 2).slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
      assert.deepEqual([hex, px(1, size / 2)[3]], [tile, 255], `左端はタイルの色 ${size}-${l}`);
    }
    const ico = await readFile(`brand/generated/logos/favicon-${l}.ico`);
    assert.equal(ico.readUInt16LE(4), 2, "ICO は 16 と 32 の 2 枚");
  }
  // assets/generated の favicon(層 B 既定)は brand/generated の層 B と同じバイト列
  for (const [a, b] of [["favicon-16.png", "favicon-16-b.png"], ["favicon-32.png", "favicon-32-b.png"], ["favicon.ico", "favicon-b.ico"]])
    assert.ok((await readFile(`assets/generated/${a}`)).equals(await readFile(`brand/generated/logos/${b}`)), a);
  const html = await readFile("brand/index.html", "utf8");
  for (const m of ['data-v="fav"', "tabbar--light", "tabbar--dark", '"favicon-a.svg":', '"favicon-b.svg":']) assert.ok(html.includes(m), m);
});

test("ガイドはロゴ 4 体系で、モーションマーク(ロゴアニメの実演・トークン表・ベクター変形の埋め込み)を持たない", async () => {
  const html = await readFile("brand/index.html", "utf8");
  for (const m of ['<a href="#logo">ロゴ 4 体系</a>', '<h2 id="logo-title">ロゴ 4 体系</h2>', "必要な場合のみ静かな不透明度フェード（opacity）で提示します。", "およそ 206:215",
    "途切れない全面の層 B 泡。四辺に均一な 9mm の白フチ"]) assert.ok(html.includes(m), m);
  assert.deepEqual([...html.matchAll(/<div class="lockup" data-lockup="([\w-]+)">/g)].map((m) => m[1]), ["symbol", "wordmark", "combo", "micro"]);
  for (const stale of ['data-lockup="motion"', "data-mm", "mm-live", "mm-table", "mm-spec", "mm-presets", "ifLogoMotion", "LOGO_MOTION", "logoMotion", "logo-enter", "logo-breathe", "logo-layer-transition",
    "motion-mark", "モーションマーク", "ロゴ 5 体系", "5 体系", "206:216", "層 B 泡 + すりガラス"]) assert.ok(!html.includes(stale), stale);
  const files = (await readdir("brand/generated/logos")).filter((n) => n.startsWith("motion-mark"));
  assert.deepEqual(files, [], "motion-mark-{a,b}.svg は作らない");
});

test("ガイドはワードマーク書体 Newsreader(opsz・wght の可変 woff2)を埋め込み、Dosis を残さない", async () => {
  const html = await readFile("brand/index.html", "utf8");
  const woff = (await readFile("assets/fonts/newsreader-latin-opsz-wght.woff2")).toString("base64");
  assert.ok(html.includes(`@font-face{font-family:"Newsreader";font-style:normal;font-weight:200 800;font-display:block;src:url(data:font/woff2;base64,${woff})`));
  for (const m of ['data-seg="w-brand"', 'data-v="470"', 'data-v="500" aria-pressed="true"', '"opsz" 36']) assert.ok(html.includes(m), m);
  assert.ok(!/Dosis/.test(html));
});

// ---------- F01 の原版と幾何 ----------
const BANNED_HEX = /#(?:9C8EDC|2FAEBF|8A7CF0|EE7C8E|CE92AB)\b/i; // 系統外の紫・シアン・橋渡しの色
const translateScale = (s) => [...s.matchAll(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)">/g)].map((m) => m.slice(1).map(Number));

test("シンボル原版は F01(256×256・閉じた部分パス 1 本・16 アンカー)で、白抜き用とワードマークの原版も揃う", async () => {
  const sym = await readFile("brand/masters/symbol-master.svg", "utf8");
  assert.ok(sym.includes('viewBox="0 0 256 256"') && sym.includes('data-ink-box="25 20.78 231 235.5"'));
  const d = sym.match(/ d="([^"]+)"/)[1];
  assert.equal((d.match(/M/g) ?? []).length, 1, "部分パス 1 本");
  assert.equal((d.match(/C/g) ?? []).length, 16, "M + C 16 本 = 16 頂点(最後の C は始点に戻る)");
  assert.ok(/Z\s*$/.test(d));
  const white = await readFile("brand/masters/symbol-white-master.svg", "utf8");
  assert.ok(white.includes('viewBox="0 0 256 256"') && white.includes('data-ink-box="25 20.78 231 235.5"') && white.match(/ d="([^"]+)"/)[1] !== d);
  for (const f of ["wordmark-master.svg", "wordmark-white-master.svg"]) {
    const w = await readFile(`brand/masters/${f}`, "utf8");
    assert.ok(w.includes('viewBox="0 0 602.29 115.64"') && (w.match(/<path /g) ?? []).length === 9 && w.includes("Newsreader"), f);
  }
});

test("生成したロゴはすべて正立(上下反転・回転なし)で、白抜きは白抜き用の原版を使う", async () => {
  const dir = "brand/generated/logos";
  for (const f of (await readdir(dir)).filter((n) => n.endsWith(".svg"))) {
    const svg = await readFile(join(dir, f), "utf8");
    assert.ok(!/scale\([-\d.]+ -[\d.]+\)|scale\(1, ?-1\)|rotate\(/.test(svg), f);
  }
  const white = (await readFile("brand/masters/symbol-white-master.svg", "utf8")).match(/ d="([^"]+)"/)[1];
  assert.ok((await readFile(join(dir, "symbol-inverse-white.svg"), "utf8")).includes(white));
  assert.ok(!(await readFile(join(dir, "symbol-mono-ink.svg"), "utf8")).includes(white));
  // 白抜き用の原版がない置き場(差し替えの検査)では墨の原版で白抜きを作る
  const { files } = buildLogos(FIXTURE, FIXTURE);
  assert.match(files["symbol-inverse-white.svg"], /fill="#FFFFFF"/);
});

test("横組みは公式パック v4 と同じ光学位置(ワードマークを +11 下げ、間隔はシンボルの幅の 0.33 倍)", async () => {
  const sharp = (await import("sharp")).default;
  const svg = await readFile("brand/generated/logos/combo-horizontal-mono-ink.svg", "utf8");
  const [[sx, sy, sk], [wx, wy, wk]] = translateScale(svg);
  const [ix0, iy0, ix1, iy1] = [25, 20.78, 231, 235.5];
  const symTop = sy + sk * iy0, symH = sk * (iy1 - iy0), symRight = sx + sk * ix1, symW = sk * (ix1 - ix0);
  assert.ok(Math.abs(symTop) < 0.01 && Math.abs(symH - 100) < 0.02, "シンボルのインクの高さを 100 に組む");
  // 公式パックの lockup-horizontal-mono.svg(配置済みのパスのベジェの外接矩形): ワードマークの高さ 0.6767・上端 0.1052(シンボルの高さ比)
  assert.ok(Math.abs(wy - 10.523) < 0.05, `ワードマークの上端 ${wy}`);
  assert.ok(Math.abs(wk * 115.64 - 67.672) < 0.05, `ワードマークの高さ ${wk * 115.64}`);
  assert.ok(Math.abs((wx - symRight) / symW - 0.33) < 0.002, `間隔 ${(wx - symRight) / symW}`);
  // x ハイトの中心(n の縦の範囲の中点)が、円の中心とインクの重心のあいだに入る(公式パック V2_br_bold: 132.0 < 138.9 < 145.2、256 単位系)
  const n = (await readFile("brand/masters/wordmark-master.svg", "utf8")).match(/<path d="([^"]+)"/g)[1];
  const ys = [];
  let cmd = "", k = 0;
  for (const t of n.slice(9, -1).match(/[A-Za-z]|-?[\d.]+/g)) {
    if (/[A-Za-z]/.test(t)) { cmd = t; k = 0; continue; }
    if (cmd === "V" || (cmd !== "H" && k % 2 === 1)) ys.push(Number(t));
    k++;
  }
  const xhMid = wy + wk * (Math.min(...ys) + Math.max(...ys)) / 2;
  const { data, info } = await sharp(Buffer.from((await readFile("brand/masters/symbol-master.svg", "utf8")).replace("currentColor", "#000"))).resize(512, 512).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let m = 0, my = 0;
  for (let i = 0; i < info.width * info.height; i++) { const a = data[i * 4 + 3]; m += a; my += a * (Math.floor(i / info.width) + 0.5); }
  const circleY = sy + sk * 132.5, massY = sy + sk * (my / m) * (256 / 512);
  assert.ok(circleY < xhMid && xhMid < massY, `円の中心 ${circleY.toFixed(2)} < x ハイトの中心 ${xhMid.toFixed(2)} < 重心 ${massY.toFixed(2)}`);
  // 256 単位系の横組み(シンボルのインク y = 43.1177〜214.0013)へ戻すと 138.9 付近(n だけで測るので ±1.5)
  const toPack = (y) => 43.1177 + (y * 170.8836) / 100;
  assert.ok(Math.abs(toPack(xhMid) - 138.9) < 1.5, `x ハイトの中心 ${toPack(xhMid).toFixed(2)}`);
  assert.ok(Math.abs(toPack(circleY) - 132.0) < 0.2 && Math.abs(toPack(massY) - 145.2) < 0.6, `${toPack(circleY)} ${toPack(massY)}`);
});

test("生成物とガイドに系統外の色(紫・シアンの橋渡し)がなく、層のグラデは公式パック v4 の 4 色・位置・向き", async () => {
  const hits = [];
  for (const d of ["brand/generated", "brand/icons", "assets/generated", "dist"])
    for (const e of await readdir(d, { recursive: true, withFileTypes: true }))
      if (e.isFile() && /\.(svg|json|css|js|ts)$/.test(e.name) && BANNED_HEX.test(await readFile(join(e.parentPath, e.name), "utf8"))) hits.push(join(e.parentPath, e.name));
  if (BANNED_HEX.test(await readFile("brand/index.html", "utf8"))) hits.push("brand/index.html");
  assert.deepEqual(hits, []);
  const b = await readFile("brand/generated/logos/symbol-layer-b.svg", "utf8"), a = await readFile("brand/generated/logos/symbol-layer-a.svg", "utf8");
  assert.ok(b.includes('<stop offset="0" stop-color="#46BC98"/><stop offset="0.48" stop-color="#46BC98"/><stop offset="0.86" stop-color="#F26E9A"/><stop offset="1" stop-color="#E44A7E"/>'));
  assert.ok(a.includes('<stop offset="0" stop-color="#165DFF"/><stop offset="0.52" stop-color="#4E8DFF"/><stop offset="0.82" stop-color="#FFDA47"/><stop offset="1" stop-color="#F5B800"/>'));
  // userSpaceOnUse の端点は、インクの外接矩形で t = 0.45·nx + 0.55·ny(層 B)・0.55·nx + 0.45·(1 − ny)(層 A)になる位置
  const ends = (s) => s.match(/x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/).slice(1).map(Number);
  const tAt = ([x1, y1, x2, y2], x, y) => ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2);
  const [ix0, iy0, ix1, iy1] = [25, 20.78, 231, 235.5];
  assert.ok(Math.abs(tAt(ends(b), ix1, iy1) - 1) < 1e-3 && Math.abs(tAt(ends(b), ix0, iy0)) < 1e-3 && Math.abs(tAt(ends(b), ix1, iy0) - 0.45) < 1e-3, "層 B");
  assert.ok(Math.abs(tAt(ends(a), ix1, iy0) - 1) < 1e-3 && Math.abs(tAt(ends(a), ix0, iy1)) < 1e-3 && Math.abs(tAt(ends(a), ix1, iy1) - 0.55) < 1e-3, "層 A");
});

test("ガイドは光学トラッキング 4 段階のトークンと和欧の見本を持ち、Newsreader の .t-brand と .num を保つ", async () => {
  const html = await readFile("brand/index.html", "utf8");
  assert.match(html, /--if-tracking-display: ?-0\.02em/);
  assert.match(html, /:lang\(en\) ?\{\s*--if-tracking-display: ?var\(--if-tracking-display-latin\)/);
  assert.ok(html.includes('id="type-tracking"'));
  for (const t of ["display", "heading", "body", "caption"]) assert.ok(html.includes(`data-track-tier="${t}"`), t);
  const sec = html.slice(html.indexOf('id="type-tracking"'), html.indexOf("<!-- ⑤b"));
  assert.equal(sec.match(/class="track-ja" lang="ja"/g)?.length, 4);
  assert.equal(sec.match(/class="track-en" lang="en"/g)?.length, 4);
  assert.match(html, /\n\.t-brand \{[^}]*var\(--if-font-brand\)[^}]*"opsz" 36[^}]*letter-spacing: -0\.02em/);
  assert.match(html, /\n\.num \{[^}]*tabular-nums/);
});

test("brand/ に大文字始まりのブランド名がない", async () => {
  const hits = [];
  for (const e of await readdir("brand", { recursive: true, withFileTypes: true })) {
    if (!e.isFile() || /\.(png|ico)$/.test(e.name)) continue;
    if (/I(?:nnerface|NNERFACE)/.test(await readFile(join(e.parentPath, e.name), "utf8"))) hits.push(e.name);
  }
  assert.deepEqual(hits, []);
});
