// tokens/tokens.json(W3C DTCG)から dist/tokens.css・dist/tailwind-theme.css・
// dist/motion-tokens.ts(コンポーネント用)・dist/motion-tokens.js と .d.ts(Node・exports 用)・
// dist/video-tokens.json(動画エンジンの Python / JS 共用)を生成する。
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { realpathSync, readFileSync, existsSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);

export async function loadTokens() {
  return JSON.parse(await readFile(new URL("tokens/tokens.json", root), "utf8"));
}

const isToken = (v) => v && typeof v === "object" && "$value" in v;
const entries = (group) => Object.entries(group).filter(([k]) => !k.startsWith("$"));

// "{primitive.color.paper-50}" を値へたどる
export function resolve(tokens, value) {
  if (typeof value !== "string" || !value.startsWith("{")) return value;
  const node = value.slice(1, -1).split(".").reduce((n, k) => n?.[k], tokens);
  if (!isToken(node)) throw new Error(`未定義の参照: ${value}`);
  return resolve(tokens, node.$value);
}

// 層 a を土台に b の差分を重ねた、解決済みの Semantic 値
export function semanticOf(tokens, layer) {
  const out = {};
  for (const l of layer === "b" ? ["a", "b"] : ["a"])
    for (const [k, t] of entries(tokens.semantic[l])) out[k] = resolve(tokens, t.$value);
  return out;
}

// 参照は CSS 変数の参照に置き換える(--if-p-… / --if-radius-… など)
function cssRef(value) {
  const m = typeof value === "string" && value.match(/^\{primitive\.([\w-]+)\.([\w-]+)\}$/);
  if (!m) return null;
  const [, group, key] = m;
  return `var(${group === "color" ? `--if-p-${key}` : `--if-${group}-${key}`})`;
}

const fmt = (t, v) => {
  if (t === "fontFamily") return v.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(", ");
  if (t === "cubicBezier") return `cubic-bezier(${v.join(", ")})`;
  return String(v);
};

function cssVars(group, prefix, type = group.$type) {
  return entries(group)
    .filter(([, t]) => isToken(t) && (typeof t.$value !== "object" || Array.isArray(t.$value)))
    .map(([k, t]) => `  ${prefix}${k}: ${cssRef(t.$value) ?? fmt(t.$type ?? type, t.$value)};`);
}

export function buildCss(tokens) {
  const p = tokens.primitive;
  const comp = entries(tokens.component).flatMap(([name, g]) => cssVars(g, `--if-c-${name}-`));
  const sem = (l) => entries(tokens.semantic[l]).map(([k, t]) => `  --if-${k}: ${cssRef(t.$value) ?? t.$value};`);
  return [
    "/* 生成物: scripts/build-tokens.mjs。直接編集しない */",
    ":root {",
    ...cssVars(p.color, "--if-p-"),
    ...cssVars(p.font, "--if-font-"),
    ...cssVars(p.space, "--if-space-"),
    ...cssVars(p.radius, "--if-radius-"),
    ...cssVars(p.ease, "--if-ease-"),
    ...cssVars(p.duration, "--if-dur-"),
    ...cssVars(p["motion-duration"], "--if-motion-duration-"),
    ...cssVars(p["motion-easing"], "--if-motion-easing-"),
    ...cssVars(p["space-fluid"], "--if-space-fluid-"),
    ...cssVars(p["text-fluid"], "--if-text-fluid-"),
    ...cssVars(p.tracking, "--if-tracking-"),
    ...comp,
    "}",
    "",
    // .if-layer-a / .if-layer-b はクラス 1 個で層を切り替えるための別名。[data-layer] は短縮形
    '.if-layer-a, [data-layer="a"], :root, [data-if-layer="a"] {',
    "  color-scheme: light;",
    ...sem("a"),
    "}",
    "",
    '.if-layer-b, [data-layer="b"], [data-if-layer="b"] {',
    "  color-scheme: light;",
    ...sem("b"),
    "}",
    "",
    // 欧文要素では display / heading を欧文値へ、入れ子の和文要素では和文値へ戻す
    ":lang(en) {",
    "  --if-tracking-display: var(--if-tracking-display-latin);",
    "  --if-tracking-heading: var(--if-tracking-heading-latin);",
    "}",
    "",
    ":lang(ja) {",
    `  --if-tracking-display: ${p.tracking.display.$value};`,
    `  --if-tracking-heading: ${p.tracking.heading.$value};`,
    "}",
    "",
    // 4 段階モーションは tokens.css だけを読む消費側でも、動きを減らす設定で 1ms に縮める(既存の --if-dur-* 部品は design-system.css の reduce 規則で止まる)
    "@media (prefers-reduced-motion: reduce) {",
    "  :root {",
    ...entries(p["motion-duration"]).map(([k]) => `    --if-motion-duration-${k}: 1ms;`),
    "  }",
    "}",
    "",
  ].join("\n");
}

export function buildTailwind(tokens) {
  const colors = [...entries(tokens.semantic.a).map(([k]) => k)];
  return [
    "/* 生成物: Tailwind CSS v4 の @theme。tokens.css を先に読み込むこと */",
    "@theme inline {",
    ...colors.map((k) => `  --color-if-${k}: var(--if-${k});`),
    ...entries(tokens.primitive.font).map(([k]) => `  --font-${k}: var(--if-font-${k});`),
    ...entries(tokens.primitive.radius).map(([k]) => `  --radius-${k}: var(--if-radius-${k});`),
    ...entries(tokens.primitive.ease).map(([k]) => `  --ease-if-${k}: var(--if-ease-${k});`),
    ...entries(tokens.primitive["motion-easing"]).map(([k]) => `  --ease-if-motion-${k}: var(--if-motion-easing-${k});`),
    ...entries(tokens.primitive["motion-duration"]).map(([k]) => `  --duration-if-motion-${k}: var(--if-motion-duration-${k});`),
    ...entries(tokens.primitive["space-fluid"]).map(([k]) => `  --spacing-fluid-${k}: var(--if-space-fluid-${k});`),
    ...entries(tokens.primitive["text-fluid"]).map(([k]) => `  --text-fluid-${k}: var(--if-text-fluid-${k});`),
    ...entries(tokens.primitive.tracking).map(([k]) => `  --tracking-${k}: var(--if-tracking-${k});`),
    "}",
    "",
  ].join("\n");
}

export function motionObject(tokens) {
  const p = tokens.primitive;
  const camel = (k) => k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  const obj = (g, f) => Object.fromEntries(entries(g).map(([k, t]) => [camel(k), f(t.$value)]));
  return {
    ease: obj(p.ease, (v) => v),
    duration: obj(p.duration, (v) => Number.parseInt(v, 10)),
    spring: obj(p.spring, (v) => v),
    // 4 段階の時間と 3 種のイージング(DS v2)。既存の duration・ease はコンポーネントのタイマーが使うので別キーにする
    scale: {
      duration: obj(p["motion-duration"], (v) => Number.parseInt(v, 10)),
      easing: obj(p["motion-easing"], (v) => v),
    },
  };
}

const MOTION_HEAD = "// 生成物: build-tokens.mjs。Motion(Web)と動画で共用する。duration は ms\n";

export function buildMotion(tokens) {
  return `${MOTION_HEAD}export const motion = ${JSON.stringify(motionObject(tokens), null, 2)} as const;\n`;
}

// Node から直接 import できる素の JS(型は buildMotionDts)
export function buildMotionJs(tokens) {
  return `${MOTION_HEAD}export const motion = Object.freeze(${JSON.stringify(motionObject(tokens), null, 2)});\n`;
}

// buildMotion の `as const` と同じ型(readonly・リテラル型)
export function buildMotionDts(tokens) {
  const type = (v, indent) => {
    if (Array.isArray(v)) return `readonly [${v.map((x) => type(x, indent)).join(", ")}]`;
    if (v && typeof v === "object") {
      const pad = "  ".repeat(indent + 1);
      return `{\n${Object.entries(v).map(([k, x]) => `${pad}readonly ${k}: ${type(x, indent + 1)};`).join("\n")}\n${"  ".repeat(indent)}}`;
    }
    return JSON.stringify(v);
  };
  return `${MOTION_HEAD}export declare const motion: ${type(motionObject(tokens), 0)};\n`;
}

// 動画エンジン(launch-demo・protocol-film・shorts の Python と JS/TS)が共用する 1 ファイル。時刻や絶対パスを入れない。
// ロゴのグラデ・比率は scripts/build-brand-system.mjs と同じ値(tests/tokens.test.mjs が brand/generated/manifest.json と突き合わせる)
// t = a·nx + b·ny(nx, ny はシンボルのインクの外接矩形で 0〜1)
const LOGO_GRADIENTS = {
  a: { direction: "bottom-left-to-top-right", t: "0.55*nx + 0.45*(1-ny)", stops: ["cobalt-500", "cobalt-400", "gold-300", "gold-500"], offsets: [0, 0.52, 0.82, 1] },
  b: { direction: "top-left-to-bottom-right", t: "0.45*nx + 0.55*ny", stops: ["emerald-400", "emerald-400", "rose-400", "rose-500"], offsets: [0, 0.48, 0.86, 1] },
};
// 公式粒状原版のファイル名は層と逆に見えるが正しい(層 A = symbolmark-b.svg、層 B = symbolmark.svg)。シンボルは両層とも同じ正立の F01
const LAYERS = {
  b: { domains: ["innerface.jp", "app.innerface.jp"], officialSymbolSvg: "assets/symbolmark.svg" },
  a: { domains: ["protocol.innerface.jp", "api.innerface.jp"], officialSymbolSvg: "assets/symbolmark-b.svg" },
};

// シンボルのインクの外接矩形は原版の data-ink-box から読む。原版のない環境(tokens/ と scripts/ だけを複製した検査)では V2_br_bold の値
const SYMBOL_INK_BOX = [25, 20.78, 231, 235.5];
function symbolInkBox() {
  const master = new URL("brand/masters/symbol-master.svg", root);
  if (!existsSync(master)) return SYMBOL_INK_BOX;
  const box = readFileSync(master, "utf8").match(/data-ink-box="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number);
  if (box?.length !== 4 || !box.every(Number.isFinite)) throw new Error("brand/masters/symbol-master.svg: data-ink-box は 4 つの数です");
  return box;
}

export function buildVideoTokens(tokens) {
  const p = tokens.primitive;
  const flat = (g) => Object.fromEntries(entries(g).map(([k, t]) => [k, resolve(tokens, t.$value)]));
  const logos = (l) => {
    const g = "brand/generated/logos/";
    return {
      symbol: `${g}symbol-layer-${l}.svg`, comboHorizontal: `${g}combo-horizontal-layer-${l}.svg`, comboStacked: `${g}combo-stacked-layer-${l}.svg`,
      appIcon180: `${g}app-icon-180-${l}.svg`, officialSymbolSvg: LAYERS[l].officialSymbolSvg,
      officialSymbolPng: `${g}symbolmark-${l}.png`, officialHorizontalPng: `${g}logotypo-yoko-${l}.png`, officialStackedPng: `${g}logotypo-${l}.png`,
    };
  };
  const layer = (l) => ({
    id: l, domains: LAYERS[l].domains,
    semantic: semanticOf(tokens, l),
    gradient: { ...LOGO_GRADIENTS[l], stops: LOGO_GRADIENTS[l].stops.map((k) => p.color[k].$value) },
    logos: logos(l),
  });
  const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  const out = {
    schemaVersion: "1.0.0",
    designSystemVersion: pkg.version,
    // 横組みの間隔はシンボルのインクの幅の 0.33 倍(公式パック v4)
    brand: { name: "innerface", lowercaseOnly: true, clearspaceRatio: 0.5, comboGapRatio: 0.33, comboGapBasis: "symbol-ink-width" },
    symbol: { name: "F01", masterPath: "brand/masters/symbol-master.svg", viewBox: [0, 0, 256, 256], inkBox: symbolInkBox(), upright: true, forbidFlip: true, forbidRotate180: true },
    primitives: { color: flat(p.color), font: flat(p.font), space: flat(p.space), radius: flat(p.radius), tracking: flat(p.tracking) },
    layers: { b: layer("b"), a: layer("a") },
    motion: motionObject(tokens),
    videoDefaults: { fps: 30, resolution: { width: 1920, height: 1080 }, shortsResolution: { width: 1080, height: 1920 }, cgCameraRule: "tripod-fixed-subtle-zoom-1.15" },
  };
  return JSON.stringify(out, null, 2) + "\n";
}

export const OUTPUTS = {
  "tokens.css": buildCss,
  "tailwind-theme.css": buildTailwind,
  "motion-tokens.ts": buildMotion,
  "motion-tokens.js": buildMotionJs,
  "motion-tokens.d.ts": buildMotionDts,
  "video-tokens.json": buildVideoTokens,
};

// import.meta.main は Node 24.2 から。24.0・24.1 でも直接実行を判定できるよう argv[1] と比べる(シンボリックリンクは実体で比べる)
const isMain = () => {
  if (import.meta.main) return true;
  if (!process.argv[1]) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(resolvePath(process.argv[1]))).href;
  } catch {
    return false;
  }
};

if (isMain()) {
  const tokens = await loadTokens();
  const dist = new URL("dist/", root);
  await mkdir(dist, { recursive: true });
  for (const [name, build] of Object.entries(OUTPUTS)) await writeFile(new URL(name, dist), build(tokens));
  console.log(`tokens: ${Object.keys(OUTPUTS).map((n) => `dist/${n}`).join(", ")}`);
}
