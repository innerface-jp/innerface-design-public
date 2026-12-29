// brand/index.html を file:// で開き、禁止事項と操作(層・配色の切替、SVG・色・アイコン・brand.md のコピーとダウンロード)を
// 実ファイルとの一致で確かめてから、スクリーンショット 6 枚を書き出す。1 つでも外れたら終了コード 1。
// 使い方: node scripts/capture-brand-guide.mjs [出力ディレクトリ](既定: work/brand-guide-screenshots)
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url);
const outDir = process.argv[2] ?? fileURLToPath(new URL("work/brand-guide-screenshots", root));
const stateDir = `${outDir}/states`; // 切替後の状態(目視レビュー用)
await mkdir(stateDir, { recursive: true });
const disk = (p) => readFile(new URL(p, root));
const html = (await disk("brand/index.html")).toString("utf8");
const fails = [];
const check = (ok, name) => {
  console.log(`${ok ? "ok" : "NG"}  ${name}`);
  if (!ok) fails.push(name);
};

// ---------- ソースの禁止事項 ----------
const BANNED = [
  [/I(?:nnerface|NNERFACE)/, "大文字始まりのブランド名"],
  [/border-left/, "border-left"],
  [/backdrop-filter/, "背景ぼかしフィルタ"],
  [/transition(-property)?\s*:\s*al{2}\b/, "transition の all 指定"], // al{2} と言い換え: 検出器がこの検査行自体を拾わないように
  [/\b\d{2} \/ [A-Z]/, "番号付き英語キッカー"],
  [/\bfetch\(/, "fetch()"],
  // 見本の数値は架空と分かる値だけ(実在しうる金額・時期を字面で書かないよう、ここでも量指定子で言い換える)
  [/¥5,0{3}|20(?:26\.12|27\.01)/, "実在しうる見本値"],
];
// 背景ぼかしは公式のすりガラス(.if-frosted-glass の規則と、その @supports の判定)だけに許す
const unfrosted = html.replace(/\.if-frosted-glass \{[^}]*\}/g, "").replace(/@supports not \(\(backdrop-filter[^{]*\{/g, "");
for (const [re, name] of BANNED) check(!re.test(re.source === "backdrop-filter" ? unfrosted : html), `ソースに ${name} がない`);
// 部品の別名(--if-c-button-radius-*)も 3 トークンの参照なので許す(tests/tokens.test.mjs と同じ基準)
const radii = [...html.matchAll(/border-radius\s*:\s*([^;}"]+)/g)].map((m) => m[1].trim())
  .filter((v) => !/^(0|0px|8px|999px|var\(--if-(c-button-)?radius-(none|control|pill)\))$/.test(v));
check(radii.length === 0, `ソースの角丸は 0 / 8px / 999px だけ ${radii.join(", ")}`);

const browser = await chromium.launch();
const errors = [], external = [];
const watch = (page) => {
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => /^(file|data|blob):/.test(r.url()) || external.push(r.url()));
};
const open = async (ctx) => {
  const page = await ctx.newPage();
  watch(page);
  await page.goto(new URL("brand/index.html", root).href);
  await page.waitForFunction(() => document.documentElement.dataset.ready === "true");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return page;
};
// smooth スクロールが止まるまで待つ(最長 5 秒)
const settle = (page) => page.evaluate(() => new Promise((ok) => {
  let last = -1, still = 0, n = 0;
  const id = setInterval(() => {
    still = window.scrollY === last ? still + 1 : 0;
    last = window.scrollY;
    if (still >= 4 || ++n > 100) { clearInterval(id); ok(); }
  }, 50);
}));
const scrollTo = async (page, sel, offset = 0) => {
  await page.evaluate(([s, o]) => {
    const el = s ? document.querySelector(s) : null;
    window.scrollTo({ top: el ? el.getBoundingClientRect().top + window.scrollY + o : 0, behavior: "instant" });
  }, [sel, offset]);
  await page.waitForTimeout(450);
};
// 状態の撮影はトーストが消えてから(直前の操作の通知が写り込まないように)
const shot = async (page, loc, path, opts = {}) => {
  await page.waitForFunction(() => !document.querySelector("#toast.is-shown"), null, { timeout: 8000 });
  await page.waitForTimeout(250);
  await (loc ?? page).screenshot({ path, ...opts });
};
// 和文を直接持つ要素で、13px 未満のものを挙げる(媒体の縮小見本 .mini は実物を縮めた図なので除く)
const smallJa = (page) => page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) =>
  el.getClientRects().length && !el.closest(".mini") && [...el.childNodes].some((n) => n.nodeType === 3 && /[぀-ヿ一-鿿]/.test(n.textContent))
  && parseFloat(getComputedStyle(el).fontSize) < 13).map((el) => `${el.tagName.toLowerCase()}.${el.className} ${getComputedStyle(el).fontSize}`));

try {
  // ---------- デスクトップ 1440×900 ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await open(ctx);
  check(await page.evaluate(() => ["470", "500", "600"].every((w) => document.fonts.check(`${w} 40px "Newsreader"`)) && document.fonts.check('600 40px "Space Grotesk"')), "Newsreader と Space Grotesk が埋め込みから読める");
  check(await page.evaluate(() => { const cs = getComputedStyle(document.querySelector(".t-brand")); return cs.fontWeight === "500" && cs.fontVariationSettings.includes('"opsz" 36'); })
    && await page.locator('[data-seg="w-brand"] [data-v="500"]').getAttribute("aria-pressed") === "true", "Newsreader の見本は既定で明るい地のワードマークと同じ wght 500・opsz 36");
  await page.locator('[data-seg="w-brand"] [data-v="470"]').click();
  check(await page.evaluate(() => getComputedStyle(document.querySelector(".t-brand")).fontWeight) === "470", "Newsreader の見本を暗い地用の wght 470 に切り替えられる");
  await page.locator('[data-seg="w-brand"] [data-v="500"]').click();
  check(await page.locator(".hero .hero__top, .hero img[data-logo]").count() === 0, "ヒーローに目次と重なるロゴを置かない");
  const small = await smallJa(page);
  check(small.length === 0, `和文は 13px 以上 ${[...new Set(small)].slice(0, 5).join(", ")}`);
  const wrapped = await page.evaluate(() => [...document.querySelectorAll(".badge")].filter((b) => b.getClientRects().length > 1 || b.offsetHeight > 26).length);
  check(wrapped === 0, `コントラストのバッジが折れない(${wrapped} 個)`);
  const spill = await page.evaluate(() => [...document.querySelectorAll(".sw .badge")].filter((b) => b.getBoundingClientRect().right > b.closest(".sw").getBoundingClientRect().right + 0.5).length);
  check(spill === 0, `色見本のバッジが隣の列へはみ出さない(${spill} 個)`);
  check(!html.includes('"AA Large"') && html.includes('"不足"') && html.includes('"見出しのみ"'), "不合格は「不足」、大きい文字だけの合格は「見出しのみ」と書く");
  const badRadius = await page.evaluate(() => [...document.querySelectorAll("*")].flatMap((el) => {
    const cs = getComputedStyle(el);
    return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomLeftRadius, cs.borderBottomRightRadius]
      .filter((v) => !["0px", "8px", "999px"].includes(v)).map((v) => `${el.tagName.toLowerCase()}.${el.className}: ${v}`);
  }));
  check(badRadius.length === 0, `計算後の角丸は 0 / 8px / 999px だけ ${[...new Set(badRadius)].slice(0, 5).join(", ")}`);

  // 光学トラッキング: 和文は 4 段階の和文値、欧文(:lang(en))は display / heading が欧文値へ切り替わる。入れ子の lang="ja" は和文値へ戻る
  const trackOff = await page.evaluate(() => {
    const want = { display: [-0.02, -0.03], heading: [-0.015, -0.02], body: [0, 0], caption: [0.02, 0.02] }, bad = [];
    for (const [tier, [ja, en]] of Object.entries(want)) for (const [sel, em] of [[".track-ja", ja], [".track-en", en]]) {
      const el = document.querySelector(`#type-tracking [data-track-tier="${tier}"] ${sel}`);
      const cs = el && getComputedStyle(el), got = cs ? parseFloat(cs.letterSpacing) || 0 : NaN, exp = cs ? em * parseFloat(cs.fontSize) : NaN;
      if (!(Math.abs(got - exp) <= 0.05)) bad.push(`${tier} ${sel} ${got} ≠ ${exp}`);
    }
    const en = document.createElement("p"), ja = document.createElement("span");
    en.lang = "en"; ja.lang = "ja";
    en.style.cssText = "position:absolute;visibility:hidden;font-size:40px";
    ja.style.letterSpacing = "var(--if-tracking-display)";
    en.append(ja);
    document.querySelector("#type-tracking").append(en);
    const nested = parseFloat(getComputedStyle(ja).letterSpacing) || 0;
    en.remove();
    if (!(Math.abs(nested - -0.02 * 40) <= 0.05)) bad.push(`入れ子の lang="ja" ${nested} ≠ -0.8`);
    return bad;
  });
  check(trackOff.length === 0, `光学トラッキング 4 段階の計算値が和文・欧文・入れ子の和文で仕様どおり ${trackOff.join(", ")}`);
  await shot(page, page.locator("#type-tracking"), `${stateDir}/typography_tracking.png`);
  await shot(page, page.locator("#type"), `${stateDir}/typography_section.png`);

  // 2 つの節にまたがる 3 枚は、後ろの節の頭が画面の下半分に来る位置で撮る
  for (const [file, sel, offset] of [
    ["01_hero_desktop.png", null, 0],
    ["02_logos_desktop.png", "#logo", 0],
    ["03_colors_typo_desktop.png", "#type", -470],
    ["04_foam_media_axes_desktop.png", "#media", -330],
    ["05_icons_brandmd_desktop.png", "#brandmd", -420],
  ]) {
    await scrollTo(page, sel, offset);
    await page.screenshot({ path: `${outDir}/${file}` });
  }
  // 目視レビュー用に全体も 1 枚
  await scrollTo(page, null);
  await page.screenshot({ path: `${outDir}/00_fullpage_desktop.png`, fullPage: true });

  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  const click = (sel) => page.locator(sel).first().click();
  const download = async (sel) => {
    const [d] = await Promise.all([page.waitForEvent("download"), click(sel)]);
    return { name: d.suggestedFilename(), bytes: await readFile(await d.path()) };
  };
  const same = async (sel, name, path) => {
    const d = await download(sel);
    check(d.name === name && d.bytes.equals(await disk(path)), `${name} のダウンロードが ${path} と一致`);
  };

  // 泡キャンバスは中身で確かめる: 指定色の画素の有無と、時間をおいた 2 枚の一致
  const hasColor = (sel, rgb) => page.evaluate(([s, [r, g, b]]) => {
    const c = document.querySelector(s), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    // alpha 212 で描くので、読み戻すと乗算済み alpha の丸めで ±数階調ずれる
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && Math.abs(d[i] - r) <= 3 && Math.abs(d[i + 1] - g) <= 3 && Math.abs(d[i + 2] - b) <= 3) return true;
    return false;
  }, [sel, rgb]);
  const frame = (sel) => page.evaluate((s) => document.querySelector(s).toDataURL(), sel);
  const twoFrames = async (sel) => { const a = await frame(sel); await page.waitForTimeout(350); return a === await frame(sel); };
  const css = (sel, prop) => page.evaluate(([s, p]) => getComputedStyle(document.querySelector(s))[p], [sel, prop]);
  const COBALT = [22, 93, 255], ROSE = [228, 74, 126];

  // 目次: 押すと節の頭へ着地し、現在地が移る
  for (const id of ["logo", "type", "icons", "brandmd", "core"]) {
    await click(`.toc a[href="#${id}"]`);
    await settle(page);
    const top = await page.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, id);
    check(Math.abs(top) <= 2 && await page.locator(`.toc a[href="#${id}"]`).getAttribute("aria-current") === "true", `目次 #${id} で節の頭へ着地する(top ${top.toFixed(0)})`);
  }

  // 層の切替と動きの停止
  await scrollTo(page, null);
  check(await hasColor("#hero-foam canvas", COBALT) && !(await hasColor("#hero-foam canvas", ROSE)), "層 A のヒーロー泡はコバルトで描かれる");
  check(!(await twoFrames("#hero-foam canvas")), "ヒーローの泡が動いている");
  await click('[data-seg="layer"] [data-v="b"]');
  await page.waitForTimeout(200);
  check(await page.evaluate(() => document.documentElement.dataset.ifLayer === "b"), "層 B へ切り替わる");
  check(await hasColor("#hero-foam canvas", ROSE) && !(await hasColor("#hero-foam canvas", COBALT)), "層 B のヒーロー泡はローズで描き直される");
  check((await page.locator(".side__logo").getAttribute("src")).includes(encodeURIComponent("#46BC98")), "目次のロゴが層 B の色になる");
  await shot(page, null, `${stateDir}/hero_layer_b.png`);
  await shot(page, page.locator("#logo"), `${stateDir}/logo_layer_b_page.png`);
  await scrollTo(page, null);
  await click('[data-seg="layer"] [data-v="a"]');
  await click("#motion-toggle");
  check(await page.evaluate(() => document.documentElement.classList.contains("is-paused")) && await twoFrames("#hero-foam canvas"), "動きを止めると泡が静止する");
  await click("#motion-toggle");
  await page.waitForTimeout(200);
  check(!(await twoFrames("#hero-foam canvas")), "再生すると泡がまた動く");

  // ロゴの配色・コピー・ダウンロード
  await click('[data-seg="colorway"] [data-v="mono-ink"]');
  check(await page.locator('[data-lockup="symbol"] .lockup__file').textContent() === "symbol-mono-ink.svg", "配色を主墨に切り替えられる");
  await click('[data-lockup="symbol"] [data-act="copy"]');
  check(await clip() === (await disk("brand/generated/logos/symbol-mono-ink.svg")).toString("utf8"), "シンボルの SVG コピーが生成ファイルと一致");
  check(await page.locator("#toast.is-shown").count() === 1, "コピーでトーストが出る");
  await same('[data-lockup="symbol"] [data-act="download"]', "symbol-mono-ink.svg", "brand/generated/logos/symbol-mono-ink.svg");
  await click('[data-seg="colorway"] [data-v="inverse-white"]');
  await same('[data-lockup="combo"] [data-act="download"]', "combo-horizontal-inverse-white.svg", "brand/generated/logos/combo-horizontal-inverse-white.svg");
  await click('[data-seg="colorway"] [data-v="official-b"]');
  await same('[data-lockup="symbol"] [data-act="download"]', "symbolmark.svg", "assets/symbolmark.svg");
  await same('[data-lockup="combo"] [data-act="download"]', "logotypo-yoko-b.png", "brand/generated/logos/logotypo-yoko-b.png");
  await shot(page, page.locator("#logo"), `${stateDir}/logo_official_b.png`);
  await click('[data-seg="colorway"] [data-v="official-a"]');
  check(await page.locator('[data-lockup="symbol"] .stage img').evaluate((im) => im.complete && im.naturalWidth > 0), "公式粒状 層 A の原版 SVG が表示される");
  await shot(page, page.locator("#logo"), `${stateDir}/logo_official_a.png`);
  await click('[data-seg="colorway"] [data-v="inverse-white"]');
  await click('[data-seg="combo"] [data-v="stacked"]');
  await click("#clear-toggle");
  check(await page.locator('[data-lockup="combo"] .clear[data-on="true"]').count() === 1, "クリアスペースを表示できる");
  await shot(page, page.locator("#logo"), `${stateDir}/logo_inverse_stacked_clear.png`);
  for (const cw of ["layer-b", "mono-ink", "stamp"]) {
    await click(`[data-seg="colorway"] [data-v="${cw}"]`);
    await page.locator('[data-lockup="symbol"], [data-lockup="wordmark"], [data-lockup="combo"]').first().waitFor();
    await shot(page, page.locator("#logo .lockup").nth(2), `${stateDir}/logo_combo_${cw}.png`);
  }
  await click('[data-seg="combo"] [data-v="horizontal"]');
  await click("#clear-toggle");
  await click('[data-seg="colorway"] [data-v="layer-a"]');
  await click('[data-seg="micro"] [data-v="180"]');
  await same('[data-lockup="micro"] [data-act="download"]', "app-icon-180-a.svg", "brand/generated/logos/app-icon-180-a.svg");
  // favicon: 明暗 2 種のタブに実寸 16px で並び、SVG をダウンロード・コピーできる
  await click('[data-seg="micro"] [data-v="fav"]');
  await same('[data-lockup="micro"] [data-act="download"]', "favicon-a.svg", "brand/generated/logos/favicon-a.svg");
  await click('[data-lockup="micro"] [data-act="copy"]');
  check(await clip() === (await disk("brand/generated/logos/favicon-a.svg")).toString("utf8"), "favicon の SVG コピーが生成ファイルと一致");
  check(await page.evaluate(() => [".tabbar--light", ".tabbar--dark"].every((s) => { const im = document.querySelector(`[data-lockup="micro"] ${s} img`); return im?.complete && im.naturalWidth > 0 && im.getBoundingClientRect().width === 16; })), "favicon がライトタブ・ダークタブに実寸 16px で表示される");
  await page.mouse.move(0, 0);
  await shot(page, page.locator('[data-lockup="micro"]'), `${stateDir}/micro_favicon_layer_a.png`);
  await click('[data-seg="colorway"] [data-v="layer-b"]');
  await same('[data-lockup="micro"] [data-act="download"]', "favicon-b.svg", "brand/generated/logos/favicon-b.svg");
  await page.mouse.move(0, 0);
  await shot(page, page.locator('[data-lockup="micro"]'), `${stateDir}/micro_favicon_layer_b.png`);
  await click('[data-seg="colorway"] [data-v="layer-a"]');

  // 色のコピー
  await click('[data-color-panel="primitive"] button.copy[data-copy="#0F7356"]');
  check(await clip() === "#0F7356", "色の HEX をコピーできる");
  await click('[data-color-panel="primitive"] button.copy[data-copy="var(--if-p-emerald-600)"]');
  check(await clip() === "var(--if-p-emerald-600)", "色の CSS 変数をコピーできる");
  await click('[data-seg="color"] [data-v="b"]');
  await click('[data-color-panel="b"] button.copy[data-copy="var(--if-primary)"]');
  check(await clip() === "var(--if-primary)", "Semantic 層 B の変数をコピーできる");
  await shot(page, page.locator("#color"), `${stateDir}/color_semantic_b.png`);
  await click('[data-seg="color"] [data-v="a"]');
  await shot(page, page.locator("#color"), `${stateDir}/color_semantic_a.png`);

  // 試し場(止めた状態で、切替の前後に絵が変わるか)と媒体
  await scrollTo(page, null);
  await click("#motion-toggle");
  await scrollTo(page, "#foam");
  const sbCanvas = "#sandbox canvas", before = await frame(sbCanvas);
  await click('[data-seg="sb-base"] [data-v="print"]');
  check(await frame(sbCanvas) !== before && await css(sbCanvas, "filter") === "blur(1.5px)", "試し場の印刷基準で泡が ZOOM 1.15・blur 1.5px に描き直される");
  await click('[data-seg="sb-veil"] [data-v="0.8"]');
  check(await css("#sandbox .if-foam__veil", "backgroundColor") === "rgba(246, 246, 245, 0.8)", "試し場の白ベールを 0.80 にできる");
  await shot(page, page.locator(".sandbox"), `${stateDir}/sandbox_print_veil080.png`);
  await click('[data-seg="sb-veil"] [data-v="0"]');
  await click('[data-seg="sb-layer"] [data-v="b"]');
  check(await hasColor(sbCanvas, ROSE), "試し場を層 B にするとローズで描かれる");
  await shot(page, page.locator(".sandbox"), `${stateDir}/sandbox_layer_b_veil000.png`);
  for (const ax of ["lp", "amb", "con", "poster"]) {
    await click(`[data-seg="axis"] [data-v="${ax}"]`);
    check(await page.locator("[data-axis]:not([hidden])").count() === 1 && await page.locator(`[data-axis="${ax}"]`).isVisible(), `媒体 ${ax} だけが表示される`);
    await shot(page, page.locator(".axes"), `${stateDir}/media_${ax}.png`);
  }
  await click("#motion-toggle");

  // アイコンの絞り込み・コピー・ダウンロード
  for (const [cat, n] of [["tool", 4], ["boundary", 8], ["signal", 6], ["all", 18]]) {
    await click(`[data-seg="ic-cat"] [data-v="${cat}"]`);
    check(await page.locator(".icon-cell:not([hidden])").count() === n, `アイコンの分類 ${cat} で ${n} 点`);
  }
  check(await page.locator("#icon-grid .btn").count() === 0 && await page.locator("#icon-grid .icon-tile").count() === 18, "アイコンはタイル 18 枚がそのままコピーのボタン(ボタンの羅列なし)");
  await click('[data-seg="ic-size"] [data-v="16"]');
  check(await page.locator('.icon-cell[data-name="mute-receive"] .icon-tile__glyph svg').getAttribute("width") === "16", "アイコンの大きさを 16px にできる");
  await click('.icon-cell[data-name="mute-receive"] .icon-tile');
  check(await clip() === (await disk("brand/icons/mute-receive.svg")).toString("utf8"), "タイルを押すとアイコンの SVG コピーが brand/icons と一致");
  await same('.icon-cell[data-name="auto-detect-off"] .icon-dl', "auto-detect-off.svg", "brand/icons/auto-detect-off.svg");
  await same("#icon-sprite", "innerface-icons-sprite.svg", "brand/icons/sprite.svg");
  check((await disk("brand/icons/sprite.svg")).toString("utf8").match(/<symbol id="if-icon-/g)?.length === 18, "スプライトに 18 点の symbol がある");

  // brand.md
  await click('#brandmd [data-md="copy"]');
  check(await clip() === (await disk("brand.md")).toString("utf8"), "brand.md のコピーが実ファイルと一致");
  await same('#brandmd [data-md="download"]', "brand.md", "brand.md");
  await ctx.close();

  // ---------- モバイル 390×844 ----------
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const mpage = await open(mctx);
  const fits = () => mpage.evaluate(() => document.documentElement.scrollWidth <= 390);
  check(await fits(), "390px 幅で横にはみ出さない");
  await mpage.screenshot({ path: `${outDir}/06_mobile_390.png` });
  // 切り替えて初めて組まれる面でも、はみ出さない
  const tap = (sel) => mpage.locator(sel).first().click();
  for (const [sel, name] of [
    ['[data-seg="colorway"] [data-v="official-a"]', "公式粒状"], ['[data-seg="combo"] [data-v="stacked"]', "縦組み"], ["#clear-toggle", "クリアスペース"],
    ['[data-seg="color"] [data-v="b"]', "Semantic 層 B"], ['[data-seg="axis"] [data-v="amb"]', "アンビエント"], ['[data-seg="axis"] [data-v="con"]', "コンソール"],
    ['[data-seg="axis"] [data-v="poster"]', "ポスター"], ['[data-seg="ic-size"] [data-v="32"]', "アイコン 32"],
  ]) {
    await tap(sel);
    check(await fits(), `390px 幅で ${name} に切り替えてもはみ出さない`);
  }
  // タッチでは押せる高さ 44px 以上(コピー・小ボタン・アイコンの補助ボタン)
  check(await mpage.evaluate(() => matchMedia("(pointer: coarse)").matches), "モバイルの撮影は pointer: coarse で組まれる");
  const lowTargets = await mpage.evaluate(() => [...document.querySelectorAll(".copy, .btn--sm, .btn, .icon-dl, .seg button")]
    .filter((el) => el.getClientRects().length && !el.closest(".mini") && el.getBoundingClientRect().height < 44).map((el) => el.className || el.textContent));
  check(lowTargets.length === 0, `タッチの操作要素は高さ 44px 以上 ${lowTargets.slice(0, 4).join(", ")}`);
  // 注記はクリアスペースの破線と重ならない(公式粒状・縦組み・クリアスペース表示の状態)
  check(await mpage.evaluate(() => {
    const n = document.querySelector('[data-lockup="combo"] .stage__note'), c = document.querySelector('[data-lockup="combo"] .clear[data-on="true"]');
    if (!n || !c) return false;
    const a = n.getBoundingClientRect(), b = c.getBoundingClientRect();
    return a.top >= b.bottom || a.bottom <= b.top;
  }), "390px で注記がクリアスペースの破線と重ならない");
  // Semantic 表は横スクロールなしで実測比まで見える
  check(await mpage.evaluate(() => { const t = document.querySelector('[data-color-panel="b"] .table-scroll'); return t.scrollWidth <= t.clientWidth; }), "390px で Semantic 表の実測比の列が切れない");
  const mSmall = await smallJa(mpage);
  check(mSmall.length === 0, `390px でも和文は 13px 以上 ${[...new Set(mSmall)].slice(0, 5).join(", ")}`);
  await tap('[data-seg="color"] [data-v="primitive"]');
  check(await mpage.evaluate(() => [...document.querySelectorAll(".sw .badge")].every((b) => b.getBoundingClientRect().right <= b.closest(".sw").getBoundingClientRect().right + 0.5)), "390px で色見本のバッジが隣の列へはみ出さない");
  await tap('.toc a[href="#icons"]');
  await settle(mpage);
  await mpage.waitForTimeout(400);
  const mTop = await mpage.evaluate(() => document.getElementById("icons").getBoundingClientRect().top);
  check(mTop >= 40 && mTop <= 56, `モバイルの目次 #icons で目次帯の下へ着地する(top ${mTop.toFixed(0)})`);
  check(await mpage.evaluate(() => { const a = document.querySelector('.toc a[aria-current="true"]'), bar = a.parentElement.getBoundingClientRect(), r = a.getBoundingClientRect(); return a.getAttribute("href") === "#icons" && r.left >= bar.left - 1 && r.right <= bar.right + 1; }), "モバイルの目次帯が現在地のリンクまで横に送られる");
  await mpage.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await mpage.waitForTimeout(400);
  await shot(mpage, null, `${stateDir}/mobile_fullpage.png`, { fullPage: true });
  await mctx.close();
} finally {
  await browser.close();
}

check(errors.length === 0, `コンソールとページのエラーが 0 件 ${errors.slice(0, 3).join(" / ")}`);
check(external.length === 0, `外部への読み込みが 0 件 ${external.slice(0, 3).join(" / ")}`);
console.log(fails.length ? `\n${fails.length} 件が外れました` : `\nすべて合格。スクリーンショット: ${outDir}`);
process.exitCode = fails.length ? 1 : 0;
