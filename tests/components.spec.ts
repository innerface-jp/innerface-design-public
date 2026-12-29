import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import sharp from "sharp";

// 提出用のスクリーンショットの保存先。SHOTS_DIR で変えられる
const SHOTS = process.env.SHOTS_DIR ?? "test-results/screenshots";
// 目視確認用(開いたポップオーバーやシートなど)
const INSPECT = "test-results/inspect";
mkdirSync(SHOTS, { recursive: true });
mkdirSync(INSPECT, { recursive: true });

const STORYBOOK = "http://[::1]:6008/";
const COMPONENTS = `${STORYBOOK}iframe.html?id=innerface-components--all-components&viewMode=story`;
const PIXEL_FOAM = `${STORYBOOK}iframe.html?id=innerface-brand--pixel-foam&viewMode=story`;
const DESKTOP = { width: 1280, height: 800 };
const MOBILE = { width: 390, height: 844 };

// pageerror と console.error を集め、各テストの最後に 0 件であることを確かめる
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });
  return errors;
}

// 表示用 canvas の 2 時点を比べる。ピクセルはページ内に置いたまま、塗られた数と変わった数だけを返す
async function foamFrames(page: Page, gapMs: number) {
  const snap = () => page.locator(".if-foam__canvas").evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    const w = window as unknown as { __prev?: Uint8ClampedArray };
    let painted = 0, changed = 0;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i]) painted++;
      if (w.__prev && (d[i] !== w.__prev[i] || d[i - 3] !== w.__prev[i - 3])) changed++;
    }
    w.__prev = d;
    return { painted, changed, total: d.length / 4 };
  });
  const a = await snap();
  await page.waitForTimeout(gapMs);
  const b = await snap();
  return { painted: a.painted, changed: b.changed, total: a.total };
}

// 要素の文字が 1 行に収まっているか(文字範囲の矩形の行頭位置が 1 種類だけ)
const singleLine = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) =>
    els.map((el) => {
      // 読み上げ対象外(aria-hidden)の重ね表示を除いた文字ノードだけを測る
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement!.closest("[aria-hidden=true]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      const tops = new Set<number>();
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of Array.from(range.getClientRects())) if (r.width > 0) tops.add(Math.round(r.bottom));
      }
      return { text: el.textContent, nowrap: getComputedStyle(el).whiteSpace === "nowrap", oneLine: tops.size <= 1 };
    }),
  );

// 移設元では LP で検査していた。ここでは Storybook の Story で同じ性質を確かめる
test.describe("LP から Story へ向け直した検査", () => {
  test("生成的ドット泡網目: 400ms で変化し、backdrop-filter なし・canvas に blur(4px)", async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(DESKTOP);
    await page.goto(PIXEL_FOAM);
    await page.waitForTimeout(300);
    const f = await foamFrames(page, 400);
    console.log(`foam: painted=${f.painted} changed=${f.changed} / ${f.total}`);
    expect(f.painted).toBeGreaterThan(1000);
    expect(f.changed).toBeGreaterThan(f.total * 0.01);
    const style = await page.locator(".if-foam__canvas").evaluate((c) => { const s = getComputedStyle(c); return { filter: s.filter, z: s.zIndex, transform: s.transform }; });
    expect(style.filter).toBe("blur(4px)");
    expect(style.z).toBe("1");
    expect(style.transform).not.toBe("none");
    const layers = await page.locator(".if-foam > *").evaluateAll((els) => els.map((e) => [e.className, getComputedStyle(e).zIndex]));
    expect(layers).toEqual([["if-foam__air", "0"], ["if-foam__canvas", "1"], ["if-foam__veil", "2"], ["if-foam__grain", "3"]]);
    const grain = await page.locator(".if-foam__grain").evaluate((e) => { const s = getComputedStyle(e); return [s.opacity, s.mixBlendMode, s.backgroundImage.startsWith('url("data:image/png')]; });
    expect(grain).toEqual(["0.22", "overlay", true]);
    const backdrop = await page.evaluate(() => Array.from(document.querySelectorAll("*")).filter((e) => { const v = getComputedStyle(e).backdropFilter; return v && v !== "none"; }).length);
    expect(backdrop).toBe(0);
    expect(errors).toEqual([]);
  });

  test("prefers-reduced-motion: 泡網目は初期フレームで止まる", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP);
    await page.goto(PIXEL_FOAM);
    await page.waitForTimeout(300);
    const f = await foamFrames(page, 400);
    expect(f.painted).toBeGreaterThan(1000);
    expect(f.changed).toBe(0);
  });
  test("開示段階: 補足文が即時に切り替わる", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(`${STORYBOOK}iframe.html?id=innerface-components--disclosure&viewMode=story`);
    const note = page.locator(".if-seg__note");
    await page.getByRole("radio", { name: "渡さない" }).click();
    // クリック直後に同期で読み、フェードの途中でないこと
    expect(await note.evaluate((e) => [e.textContent, getComputedStyle(e).opacity, getComputedStyle(e).transitionDuration])).toEqual(["自分の端末だけに留めます。相手にも AI にも渡りません。", "1", "0s"]);
    await page.getByRole("radio", { name: "全部伝える" }).click();
    expect(await note.textContent()).toBe("同意した相手へ本文ごと届け、不要になればすぐ閉じられます。");
    await page.getByRole("radio", { name: "AIにだけ渡す" }).click();
    expect(await note.textContent()).toBe("要約や相談に必要な範囲だけを、許可した AI へ渡します。");
  });

  test("ロゴは寸法を持ち、読み込みの前後でレイアウトが動かない", async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(DESKTOP);
    await page.goto(`${STORYBOOK}iframe.html?id=innerface-brand--brand-marks&viewMode=story`);
    await page.waitForLoadState("networkidle");
    const dims = (sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => [e.getAttribute("width"), e.getAttribute("height")]));
    // BrandMark と BrandMarkOriginal の横置きが 1 つずつ、縦積みが 1 つずつ
    expect(await dims(".if-brand__yoko")).toEqual([["957", "200"], ["957", "200"]]);
    expect(await dims(".if-brand__word")).toEqual([["1167", "224"], ["1167", "224"]]);
    expect(await dims(".if-brand__symbol[data-variant=symbol]")).toEqual([["144", "144"], ["18", "18"]]);
    expect(await page.locator(".if-brand__yoko").evaluateAll((els) => els.map((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth))).toEqual([957, 957]);
    expect(errors).toEqual([]);
  });
});

test.describe("コンポーネント", () => {
  for (const [name, vp] of [["desktop-1280", DESKTOP], ["mobile-390", MOBILE]] as const) {
    test(`${name}: ツールチップ 1 行・タブと URL コピーが折り返さない`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.setViewportSize(vp);
      await page.goto(COMPONENTS);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      expect((await singleLine(page, ".if-tip-trigger, .if-tabs__trigger, .if-url .if-btn, .if-btn")).filter((t) => !t.nowrap || !t.oneLine)).toEqual([]);

      // 初回は 300ms 待ってから開き、続けて別のトリガーへ移ると待たずに開く
      const triggers = page.locator(".if-tip-trigger");
      await triggers.nth(1).hover();
      await page.waitForTimeout(120);
      await expect(page.locator(".if-tip")).toHaveCount(0);
      await expect(page.locator(".if-tip")).toBeVisible();
      // 実際のポインタと同じく数段に分けて隣へ移す(1 回で跳ぶと Radix の猶予領域の判定に入る)
      const box = (await triggers.nth(2).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
      const next = page.locator(".if-tip", { hasText: "指定した AI だけが読めます" });
      await expect(next).toHaveAttribute("data-state", "instant-open", { timeout: 100 });
      const tip = await singleLine(page, ".if-tip");
      expect(tip.length).toBeGreaterThan(0);
      expect(tip.filter((t) => !t.nowrap || !t.oneLine)).toEqual([]);
      await page.mouse.move(4, 4, { steps: 6 });
      await expect(page.locator(".if-tip")).toHaveCount(0);

      await page.screenshot({ path: `${SHOTS}/components-${name}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
  }

  test("閉じたシートは DOM から外れてページ高さを変えず、閉じ遷移中は visibility を遅らせて hidden にする", async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(MOBILE);
    await page.goto(COMPONENTS);
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    await expect(page.getByRole("button", { name: "詳細を開く" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const before = await height();
    await expect(page.locator(".if-sheet")).toHaveCount(0);
    await page.getByRole("button", { name: "詳細を開く" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveCSS("position", "fixed");
    await page.waitForTimeout(450);
    await sheet.getByRole("button", { name: "閉じる" }).last().click();
    // 閉じアニメ中: data-open が外れ、visibility は遅延で hidden に落ちる
    await expect(page.locator(".if-sheet:not([data-open])")).toHaveCount(1);
    expect(await page.locator(".if-sheet").evaluate((e) => getComputedStyle(e).transitionProperty)).toContain("visibility");
    await expect(page.locator(".if-sheet")).toHaveCount(0);
    expect(await height()).toBe(before);
    // 閉じたあとに周囲が aria-hidden や pointer-events: none のまま残らない
    expect(await page.evaluate(() => [document.body.style.pointerEvents, document.querySelectorAll("[aria-hidden=true][data-aria-hidden]").length])).toEqual(["", 0]);
    await page.getByRole("button", { name: "詳細を開く" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".if-sheet")).toHaveCount(0);
    // ハンドルを下へドラッグすると閉じ、少しだけ動かして離すと元へ戻る
    await page.getByRole("button", { name: "詳細を開く" }).click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${INSPECT}/sheet-open-390.png` });
    const handle = (await page.locator(".if-sheet__handle").boundingBox())!;
    const hx = handle.x + handle.width / 2, hy = handle.y + handle.height / 2;
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx, hy + 20, { steps: 4 });
    await page.waitForTimeout(200);
    await page.mouse.up();
    await expect(page.locator(".if-sheet[data-open]")).toHaveCount(1);
    await page.waitForTimeout(450);
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx, hy + 260, { steps: 5 });
    await page.mouse.up();
    await expect(page.locator(".if-sheet")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("2 段階確認・長押し失効・ポップオーバー・アコーディオン", async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    // 2 段階確認: 400ms 以内の 2 回目は無視し、そのあとの 2 回目で実行する
    const confirm = page.locator(".if-confirm .if-btn--danger");
    await confirm.click();
    await expect(confirm).toHaveText("もう一度押して失効");
    // 確認待ちはホバーしても確認待ちの色(--if-danger-active)のまま
    await confirm.hover();
    await expect(confirm).toHaveAttribute("data-armed");
    await expect(confirm).toHaveCSS("background-color", "rgb(138, 33, 68)");
    await confirm.click();
    await expect(confirm).toHaveText("もう一度押して失効");
    await expect(page.getByText("リンクを失効しました")).toHaveCount(0);
    await page.waitForTimeout(450);
    await confirm.click();
    await expect(page.getByText("リンクを失効しました")).toBeVisible();
    await expect(confirm).toHaveText("リンクを失効");
    await page.screenshot({ path: `${INSPECT}/toast-1280.png` });
    // キャンセルで戻る
    await confirm.click();
    await page.getByRole("button", { name: "キャンセル" }).last().click();
    await expect(confirm).toHaveText("リンクを失効");
    // 長押し: 700ms で離すと何も起きず、1.5 秒押し続けると失効する
    const hold = (await page.locator(".if-hold").boundingBox())!;
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(900);
    await expect(page.getByText("すぐに失効しました")).toHaveCount(0);
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
    await expect(page.getByText("すぐに失効しました")).toBeVisible();
    // ポップオーバー: 開いて項目を選ぶと閉じる
    await page.getByRole("button", { name: "操作" }).first().click();
    const pop = page.locator(".if-popover");
    await expect(pop).toBeVisible();
    await expect(pop).toContainText("開示先を変える");
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${INSPECT}/popover-1280.png` });
    await pop.getByText("開示先を変える").click();
    await expect(pop).toHaveCount(0);
    // アコーディオン: 行の見出しで詳細を開閉する
    const title = page.locator(".if-list__title-btn").first();
    await expect(title).toHaveAttribute("aria-expanded", "false");
    await title.click();
    await expect(title).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("相手が開くたびに本文を復号します。")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("全 Story を層 A / B で開いてもエラー 0 件", async ({ page, request }) => {
    const index = await (await request.get(`${STORYBOOK}index.json`)).json();
    const ids = Object.values(index.entries as Record<string, { id: string; type: string }>).filter((e) => e.type === "story").map((e) => e.id);
    expect(ids.length).toBeGreaterThanOrEqual(16);
    await page.setViewportSize(DESKTOP);
    for (const layer of ["a", "b"]) {
      for (const id of ids) {
        const errors = watchErrors(page);
        await page.goto(`${STORYBOOK}iframe.html?id=${id}&viewMode=story&globals=layer:${layer}`);
        await expect(page.locator("#storybook-root > *").first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.dataset.ifLayer), id).toBe(layer);
        if (id === "innerface-brand--brand-marks") await page.screenshot({ path: `${INSPECT}/brand-marks-${layer}.png` });
        expect(errors, `${id} / layer ${layer}`).toEqual([]);
        page.removeAllListeners("pageerror");
        page.removeAllListeners("console");
      }
    }
  });

  test("prefers-reduced-motion: 切替の transition とポップアップのアニメーションが止まる", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    const dur = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).transitionDuration.split(",").every((d) => parseFloat(d) === 0));
    expect(await dur(".if-seg__active")).toBe(true);
    expect(await dur(".if-btn")).toBe(true);
    await page.locator(".if-tip-trigger").first().hover();
    await expect(page.locator(".if-tip")).toBeVisible();
    expect(await page.locator(".if-tip").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
    // 2 段階確認は確認待ちでも動きを足さない(バーも出さない)。長押しの塗りも動かさない(判定は JS タイマーのまま)
    await page.mouse.move(4, 4, { steps: 6 });
    await page.locator(".if-confirm .if-btn--danger").click();
    await expect(page.locator(".if-confirm .if-btn--danger[data-armed]")).toHaveCount(1);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const hold = (await page.locator(".if-hold").boundingBox())!;
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(50);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.mouse.up();
  });
});

// キーボードの Tab で selector に当たるまで進める(:focus-visible にするため、focus() ではなく Tab で当てる)
async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate((s) => document.activeElement?.matches(`${s}:focus-visible`) ?? false, selector)) return;
  }
  throw new Error(`${selector} にフォーカスが届きません`);
}

// 要素の外周から offset 離れた幅 width の帯(outline の位置)に、フォーカス輪の色(層の --if-focus-ring)の画素がどれだけあるかを辺ごとに割合で返す
async function ringCoverage(page: Page, selector: string, offset: number, width: number) {
  const box = (await page.locator(selector).first().boundingBox())!;
  const [R, G, B] = (await page.locator(selector).first().evaluate((el) => getComputedStyle(el).outlineColor)).match(/\d+/g)!.map(Number);
  const pad = Math.max(0, offset) + width + 4;
  const clip = { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
  const { data, info } = await sharp(await page.screenshot({ clip })).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const dark = (x: number, y: number) => { const i = (Math.round(y) * info.width + Math.round(x)) * 4; return Math.abs(data[i] - R) + Math.abs(data[i + 1] - G) + Math.abs(data[i + 2] - B) < 90; };
  const mid = offset + width / 2;
  const xs = Array.from({ length: Math.floor(box.width) - 8 }, (_, i) => pad + 4 + i);
  const ys = Array.from({ length: Math.floor(box.height) - 8 }, (_, i) => pad + 4 + i);
  const rate = (pts: number[][]) => pts.filter(([x, y]) => dark(x, y)).length / pts.length;
  return {
    top: rate(xs.map((x) => [x, pad - mid])),
    bottom: rate(xs.map((x) => [x, pad + box.height + mid - 1])),
    left: rate(ys.map((y) => [pad - mid, y])),
    right: rate(ys.map((y) => [pad + box.width + mid - 1, y])),
  };
}
const allSides = (r: Record<string, number>, min = 0.9) => Object.values(r).every((v) => v >= min);

// 出たトーストの件数を数える(Sonner は 4 秒で消すので、表示中の件数ではなく出現した件数を見る)
async function toastCounter(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __toasts: number };
    w.__toasts = 0;
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of Array.from(m.addedNodes)) {
        if (!(n instanceof HTMLElement)) continue;
        w.__toasts += (n.matches("[data-sonner-toast]") ? 1 : 0) + n.querySelectorAll("[data-sonner-toast]").length;
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __toasts: number }).__toasts);
}

test.describe("Round 1 の回帰", () => {
  test("P1-1: 開示段階の選択中の項目にフォーカスすると、トラックの外側にリングが 4 辺とも見える", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    await page.waitForLoadState("networkidle");
    await tabTo(page, ".if-seg__opt");
    const ring = await ringCoverage(page, ".if-seg__track", 2, 2);
    expect(allSides(ring), JSON.stringify(ring)).toBe(true);
  });

  test("P1-7: タブのフォーカスリングが一覧の縁で切れない", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    await page.waitForLoadState("networkidle");
    await tabTo(page, ".if-tabs__trigger");
    const first = await ringCoverage(page, ".if-tabs__trigger:focus", -2, 2);
    expect(allSides(first), JSON.stringify(first)).toBe(true);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    const second = await ringCoverage(page, ".if-tabs__trigger:focus", -2, 2);
    expect(allSides(second), JSON.stringify(second)).toBe(true);
    // R2 P2-2: リング(内側 2px)が文字に重ならないよう、文字はタブの箱から左右 4px 以上内側にある
    const gaps = await page.locator(".if-tabs__trigger").evaluateAll((els) => els.map((el) => {
      const box = el.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el.firstChild!); // 文字ノードだけ(下線の span は含めない)
      const text = range.getBoundingClientRect();
      return Math.min(text.left - box.left, box.right - text.right);
    }));
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(4);
  });

  test("P1-3 / P2-2: 2 段階確認は Enter の押しっぱなしで確定せず、キャンセルと時間切れでフォーカスが元のボタンへ戻る", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    const confirm = page.locator(".if-confirm .if-btn--danger");
    const cancel = page.locator(".if-confirm .if-btn--ghost");
    const toasts = await toastCounter(page);
    await confirm.focus();
    await page.keyboard.down("Enter");
    await expect(confirm).toHaveText("もう一度押して失効");
    await page.waitForTimeout(550);
    // OS のキーリピート相当(repeat=true の keydown)
    for (let i = 0; i < 3; i++) { await page.keyboard.down("Enter"); await page.waitForTimeout(33); }
    await page.keyboard.up("Enter");
    await page.waitForTimeout(150);
    expect(await toasts()).toBe(0);
    await expect(confirm).toHaveText("もう一度押して失効");
    // キャンセルを Enter で押す
    await page.keyboard.press("Tab");
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(confirm).toHaveText("リンクを失効");
    await expect(confirm).toBeFocused();
    // キャンセルにフォーカスを置いたまま 5 秒の時間切れを待つ
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(cancel).toBeFocused();
    await expect(confirm).toHaveText("リンクを失効", { timeout: 6000 });
    await expect(confirm).toBeFocused();
  });

  test("P1-4: 長押しはボタンの外へ出るか右ボタンなら発火しない", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    const hold = page.locator(".if-hold");
    const toasts = await toastCounter(page);
    const b = (await hold.boundingBox())!;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(150);
    await page.mouse.move(x + 420, y + 260, { steps: 8 });
    await page.waitForTimeout(1500);
    await expect(hold).not.toHaveAttribute("data-holding");
    await page.mouse.up();
    await page.mouse.move(x, y);
    await page.mouse.down({ button: "right" });
    await page.waitForTimeout(1550);
    await page.mouse.up({ button: "right" });
    // 外へ出て押したまま戻り、少し待ってから離しても、続く click で確認待ちにならない
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 420, y + 260, { steps: 4 });
    await page.mouse.move(x, y, { steps: 4 });
    await page.waitForTimeout(150);
    await page.mouse.up();
    await page.waitForTimeout(100);
    await expect(hold).not.toHaveAttribute("data-armed");
    expect(await toasts()).toBe(0);
  });

  test("P1-4: タッチで指をボタンの外へずらすと長押しが止まる", async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: DESKTOP });
    const page = await context.newPage();
    await page.goto(COMPONENTS);
    const hold = page.locator(".if-hold");
    const toasts = await toastCounter(page);
    const b = (await hold.boundingBox())!;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    const cdp = await context.newCDPSession(page);
    const touch = (type: string, points: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await touch("touchStart", [{ x, y }]);
    await page.waitForTimeout(150);
    await expect(hold).toHaveAttribute("data-holding");
    for (let i = 1; i <= 6; i++) await touch("touchMove", [{ x: x + i * 60, y: y + i * 40 }]);
    await page.waitForTimeout(1500);
    await expect(hold).not.toHaveAttribute("data-holding");
    await touch("touchEnd", []);
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(0);
    await context.close();
  });

  test("R2 P1: スクロールが固定された場所でも、タッチで指をボタンの外へずらすと長押しが止まる", async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: DESKTOP });
    const page = await context.newPage();
    await page.goto(COMPONENTS);
    // モーダルのスクロール固定と同じく、パンが始まらず pointercancel が届かない条件にする
    await page.evaluate(() => { document.documentElement.style.touchAction = "none"; });
    const hold = page.locator(".if-hold");
    const toasts = await toastCounter(page);
    const b = (await hold.boundingBox())!;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    const cdp = await context.newCDPSession(page);
    const touch = (type: string, points: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await touch("touchStart", [{ x, y }]);
    await page.waitForTimeout(150);
    await expect(hold).toHaveAttribute("data-holding");
    for (let i = 1; i <= 6; i++) await touch("touchMove", [{ x: x + i * 60, y: y + i * 40 }]);
    await page.waitForTimeout(1500);
    await expect(hold).not.toHaveAttribute("data-holding");
    await touch("touchEnd", []);
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(0);
    // 指を動かさない長押しは 1 件だけ失効する
    await touch("touchStart", [{ x, y }]);
    await page.waitForTimeout(1700);
    await touch("touchEnd", []);
    await page.waitForTimeout(200);
    expect(await toasts()).toBe(1);
    await expect(hold).not.toHaveAttribute("data-armed");
    await context.close();
  });

  test("R3 P1: 子に svg / span を持つ長押しボタンでも、スクロール固定下で子の上から指を外へずらすと止まる", async ({ browser }) => {
    for (const kind of ["svg", "span"] as const) {
      const context = await browser.newContext({ hasTouch: true, viewport: DESKTOP });
      const page = await context.newPage();
      await page.goto(COMPONENTS);
      await page.locator(".if-hold").waitFor();
      await page.evaluate((kind) => {
        document.documentElement.style.touchAction = "none";
        // アイコン入り・ラベルを span で包んだボタンを模して、子の要素を差し込む(React の外から足すので表示だけ変わる)
        const h = document.querySelector(".if-hold")!;
        const child = kind === "span" ? document.createElement("span") : document.createElementNS("http://www.w3.org/2000/svg", "svg");
        child.setAttribute("data-r3-child", "");
        if (kind === "span") { const t = h.firstChild!; t.replaceWith(child); child.append(t); }
        else { child.setAttribute("viewBox", "0 0 16 16"); child.innerHTML = '<rect width="16" height="16" fill="currentColor"/>'; h.prepend(child); }
      }, kind);
      const hold = page.locator(".if-hold");
      const toasts = await toastCounter(page);
      const b = (await page.locator("[data-r3-child]").boundingBox())!;
      const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      const cdp = await context.newCDPSession(page);
      const touch = (type: string, points: { x: number; y: number }[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      await touch("touchStart", [{ x, y }]);
      await page.waitForTimeout(150);
      await expect(hold).toHaveAttribute("data-holding");
      for (let i = 1; i <= 6; i++) await touch("touchMove", [{ x: x + i * 60, y: y + i * 40 }]);
      await page.waitForTimeout(1500);
      await expect(hold, kind).not.toHaveAttribute("data-holding");
      await touch("touchEnd", []);
      await page.waitForTimeout(100);
      expect(await toasts(), kind).toBe(0);
      // 子の上で指を動かさない長押しは 1 件だけ失効する
      await touch("touchStart", [{ x, y }]);
      await page.waitForTimeout(1700);
      await touch("touchEnd", []);
      await page.waitForTimeout(200);
      expect(await toasts(), kind).toBe(1);
      await context.close();
    }
  });

  test("R3 P2-1: タブの一覧は親と左右の端がそろい、余白 0 の親でも横スクロールせず、390px で 4 タブが 1 行に収まる", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(COMPONENTS);
    await page.waitForLoadState("networkidle");
    const r = await page.locator(".if-tabs").first().evaluate((tabs) => {
      const list = tabs.querySelector(".if-tabs__list")!;
      const [a, b] = [tabs.getBoundingClientRect(), list.getBoundingClientRect()];
      const edges = [b.left - a.left, b.right - a.right];
      // 余白 0 の親(スクロールする親・切り取る親)に複製して置く
      const overflow = ["auto", "hidden"].map((ov) => {
        const parent = document.createElement("div");
        parent.style.cssText = `overflow: ${ov}; padding: 0; width: 300px`;
        parent.append(tabs.cloneNode(true));
        document.body.append(parent);
        const first = parent.querySelector(".if-tabs__trigger")!.getBoundingClientRect();
        const res = { scroll: parent.scrollWidth - parent.clientWidth, firstInside: first.left >= parent.getBoundingClientRect().left };
        parent.remove();
        return res;
      });
      // 4 タブ目を足しても一覧が横スクロールしない
      const extra = list.lastElementChild!.cloneNode(true) as HTMLElement;
      extra.querySelector(".if-tabs__underline")?.remove();
      list.append(extra);
      const four = { count: list.children.length, fits: list.scrollWidth <= list.clientWidth };
      extra.remove();
      return { edges, overflow, four };
    });
    expect(r.edges).toEqual([0, 0]);
    for (const o of r.overflow) expect(o).toEqual({ scroll: 0, firstInside: true });
    expect(r.four).toEqual({ count: 4, fits: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });

  test("R2 P2-1: 開示段階は中身で幅が決まる親の中でも幅 0 にならず、320px 幅では列が等分で収まる", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    await page.waitForLoadState("networkidle");
    const widths = await page.locator(".if-seg").first().evaluate((seg) =>
      ["display: inline-block", "display: grid; grid-template-columns: auto"].map((css) => {
        const parent = document.createElement("div");
        parent.style.cssText = css;
        parent.append(seg.cloneNode(true));
        document.body.append(parent);
        const w = (parent.firstElementChild as HTMLElement).getBoundingClientRect().width;
        parent.remove();
        return w;
      }),
    );
    for (const w of widths) expect(w).toBeGreaterThan(200);
    await page.setViewportSize({ width: 320, height: 700 });
    const opts = await page.locator(".if-seg").first().locator(".if-seg__opt").evaluateAll((els) =>
      els.map((el) => ({ w: el.getBoundingClientRect().width, fits: el.scrollWidth <= el.clientWidth })),
    );
    expect(opts.length).toBeGreaterThan(1);
    for (const o of opts) {
      expect(Math.abs(o.w - opts[0].w)).toBeLessThan(0.5);
      expect(o.fits).toBe(true);
    }
  });

  test("P1-5: 長押しを経ない click は 2 段階確認になり、長押しの後の click では二重に発火しない", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(COMPONENTS);
    const hold = page.locator(".if-hold");
    const toasts = await toastCounter(page);
    const desc = await hold.getAttribute("aria-describedby");
    expect(desc).toBeTruthy();
    await expect(page.locator(`[id="${desc}"]`)).toHaveText("1.4 秒長押しで失効します。クリック操作の場合は 2 回押すと確定します。");
    // 支援技術の「実行」相当: ポインタもキーも経ない click だけを送る
    const sendClick = () => hold.evaluate((e: HTMLElement) => e.click());
    await sendClick();
    await expect(hold).toHaveAttribute("data-armed");
    await sendClick(); // 400ms 以内の 2 回目は無視する
    await page.waitForTimeout(450);
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(0);
    await sendClick();
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(1);
    await expect(hold).not.toHaveAttribute("data-armed");
    // 1 回押して 5 秒待つと確認待ちが解ける
    await sendClick();
    await expect(hold).toHaveAttribute("data-armed");
    await expect(hold).not.toHaveAttribute("data-armed", { timeout: 6000 });
    // ポインタの長押しは 1 件だけ失効し、後続の click で確認待ちにならない
    const b = (await hold.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1550);
    await page.mouse.up();
    await page.waitForTimeout(450);
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(2);
    await expect(hold).not.toHaveAttribute("data-armed");
    // 短い押下も確認待ちにしない
    await page.mouse.down();
    await page.waitForTimeout(200);
    await page.mouse.up();
    await expect(hold).not.toHaveAttribute("data-armed");
    // Enter の押しっぱなし(キーリピート)は 1.4 秒より前に確定しない
    await hold.focus();
    await page.keyboard.down("Enter");
    for (let i = 0; i < 10; i++) { await page.waitForTimeout(100); await page.keyboard.down("Enter"); }
    await page.keyboard.up("Enter");
    await page.waitForTimeout(450);
    await page.waitForTimeout(100);
    expect(await toasts()).toBe(2);
    await expect(hold).not.toHaveAttribute("data-armed");
  });

  test("P1-6 / P2-3: シートは止めてから離すと閉じず、Escape で閉じると開いたボタンへフォーカスが戻る", async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(COMPONENTS);
    const opener = page.getByRole("button", { name: "詳細を開く" });
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.waitForTimeout(450);
    const h = (await page.locator(".if-sheet__handle").boundingBox())!;
    const [hx, hy] = [h.x + h.width / 2, h.y + h.height / 2];
    await page.mouse.move(hx, hy);
    await page.mouse.down();
    await page.mouse.move(hx, hy + 12);
    await page.mouse.move(hx, hy + 24);
    await page.waitForTimeout(1200);
    await page.mouse.up();
    await page.waitForTimeout(450);
    await expect(page.locator(".if-sheet[data-open]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(page.locator(".if-sheet")).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
});
