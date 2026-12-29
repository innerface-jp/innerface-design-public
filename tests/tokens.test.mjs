// トークンの数理(コントラスト・Fluid・トラッキング・角丸・モーション)と反スロップ静的走査は Lean 4 の check-tokens で判定する。
// ここに残すのは、生成物の再現性と、Node から読めることの確認だけ
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, mkdtemp, mkdir, rm, cp, writeFile, symlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { loadTokens, OUTPUTS } from "../scripts/build-tokens.mjs";

const DS = ".";
const tokens = await loadTokens();
const SPEC = `${DS}/specs/tokens-spec-lean`;
const BIN = `${SPEC}/.lake/build/bin/check-tokens`;
const checkTokens = (...args) => {
  if (!existsSync(BIN)) execFileSync("lake", ["build"], { cwd: SPEC, stdio: "ignore", env: { ...process.env, PATH: `${homedir()}/.elan/bin:${process.env.PATH}` } });
  const r = spawnSync(BIN, args, { encoding: "utf8" });
  return { status: r.status, report: JSON.parse(r.stdout.split("\n")[0]), stderr: r.stderr };
};
const withTemp = async (prefix, fn) => {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  try { return await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
};

test("Lean 4 形式検品 (check-tokens) の --demo とリポジトリ全体走査が合格する", () => {
  for (const args of [["--demo"], ["--repo", DS]]) {
    const { status, report, stderr } = checkTokens(...args);
    assert.equal(status, 0, `${args.join(" ")}\n${stderr}`);
    assert.equal(report.valid, true);
    assert.deepEqual(report.failedAxioms, []);
  }
});

test("check-tokens --repo は反スロップ・トラッキング・コントラスト違反を実際に検出して終了コード 1 を返す", async () => {
  await withTemp("if-check-tokens-", async (dir) => {
    for (const p of ["src", "dist", ".storybook", "tokens", "brand", "assets", "scripts", "skills", "llms.txt", "brand.md", "DESIGN.md", "README.md", "package.json"])
      await cp(`${DS}/${p}`, join(dir, p), { recursive: true, filter: (s) => !s.includes("node_modules") });
    await mkdir(join(dir, "specs"));
    await cp(`${DS}/specs/README.md`, join(dir, "specs/README.md")); // ファイル単体で写す(.lake を巻き込まない)
    const css = join(dir, "src/styles/design-system.css");
    await writeFile(css, (await readFile(css, "utf8")) + "\n/* Innerface */\n.if-slop-probe { transition: all 1s; border-left: 4px solid red; }\n");
    const t = JSON.parse(await readFile(join(dir, "tokens/tokens.json"), "utf8"));
    t.primitive.tracking.display.$value = "-0.03em"; // 和文の漢字が潰れる詰め
    t.contrast.pairs.push({ layer: "a", fg: "air-soft", bg: "bg", level: "AA" }); // gold-300 on paper-50
    await writeFile(join(dir, "tokens/tokens.json"), JSON.stringify(t, null, 2));
    const { status, report, stderr } = checkTokens("--repo", dir);
    assert.equal(status, 1, stderr);
    assert.deepEqual(report.failedAxioms, ["contrast.allPairsMeetLevel", "tracking.jaKanjiFloor", "tracking.outputsSynced",
      "slop.noTransitionAll", "slop.noBorderLeftStrip", "slop.noUppercaseBrand"]);
    assert.match(stderr, /src\/styles\/design-system\.css:\d+: transition: all/);
    assert.match(stderr, /a: air-soft on bg が AA に届かない/);
    // 任意の README 2 本があっても、必須の対外文書が欠ければ入力エラー(2)ではなく REJECT(1)にする
    await rm(join(dir, "brand/guide-template.html"));
    const missing = checkTokens("--repo", dir);
    assert.equal(missing.status, 1, missing.stderr);
    assert.ok(missing.report.failedAxioms.includes("slop.noBuzzwordsOrForbiddenCopy"), missing.report.failedAxioms.join(", "));
    assert.match(missing.stderr, /走査する文書 — brand\/guide-template\.html: ファイルがない/);
  });
});

test("dist の 6 ファイルは tokens.json から再現できる", async () => {
  assert.deepEqual(Object.keys(OUTPUTS), ["tokens.css", "tailwind-theme.css", "motion-tokens.ts", "motion-tokens.js", "motion-tokens.d.ts", "video-tokens.json"]);
  for (const [name, build] of Object.entries(OUTPUTS)) assert.equal(await readFile(`${DS}/dist/${name}`, "utf8"), build(tokens), name);
  assert.equal(OUTPUTS["video-tokens.json"](tokens), OUTPUTS["video-tokens.json"](tokens), "video-tokens.json は決定的");
});

test("motion-tokens.js は Node から読め、.ts と同じ値を持つ", async () => {
  const { motion } = await import(new URL("../dist/motion-tokens.js", import.meta.url));
  const ts = await readFile(`${DS}/dist/motion-tokens.ts`, "utf8");
  assert.deepEqual(motion, JSON.parse(ts.slice(ts.indexOf("{"), ts.lastIndexOf("}") + 1)));
  assert.ok(Object.isFrozen(motion));
  assert.deepEqual(motion.scale.duration, { short: 250, moderate: 400, long: 600, veryLong: 1200 });
  assert.deepEqual(motion.scale.easing, { base: [0.25, 0.1, 0.25, 1], in: [0.42, 0, 1, 1], out: [0.23, 1, 0.32, 1] });
  assert.equal(motion.duration.hold, 1400); // 部品のタイマーが使う既存の値は変えない
});

test("build-tokens.mjs は import.meta.main なし・原版なしの環境でもシンボリックリンク経由で dist を作る", async () => {
  await withTemp("if-tokens-", async (dir) => {
    for (const p of ["scripts", "tokens", "package.json"]) await cp(`${DS}/${p}`, join(dir, p), { recursive: true });
    // import.meta.main を常に undefined にして Node 24.0・24.1 を模す。brand/masters は写さない
    const script = join(dir, "scripts/build-tokens.mjs");
    const src = await readFile(script, "utf8");
    assert.ok(src.includes("if (import.meta.main) return true;"));
    await writeFile(script, src.replace("if (import.meta.main) return true;", ""));
    await symlink(script, join(dir, "link.mjs"));
    execFileSync(process.execPath, ["link.mjs"], { cwd: dir, stdio: "ignore" });
    for (const name of Object.keys(OUTPUTS)) assert.ok(existsSync(join(dir, "dist", name)), name);
    // 原版の data-ink-box がなければ V2_br_bold の値になる
    assert.deepEqual(JSON.parse(await readFile(join(dir, "dist/video-tokens.json"), "utf8")).symbol.inkBox, [25, 20.78, 231, 235.5]);
  });
});

test("アイコンは作り直しても同じ内容になる", async () => {
  await withTemp("if-icons-", async (out) => {
    execFileSync(process.execPath, [`${DS}/scripts/build-pixel-icons.mjs`], { env: { ...process.env, ICONS_OUT: out }, stdio: "ignore" });
    const hash = async (dir) => Object.fromEntries(await Promise.all((await readdir(dir)).sort().map(async (n) => [n, createHash("sha256").update(await readFile(join(dir, n))).digest("hex")])));
    const fresh = await hash(out);
    assert.ok(Object.keys(fresh).length >= 11, `生成したファイルが少なすぎます(${Object.keys(fresh).length})`);
    assert.deepEqual(fresh, await hash(`${DS}/assets/generated`));
  });
});

test("AiTag は index から出し、公式の 16px AI スパークを描く", async () => {
  const index = await readFile(`${DS}/src/index.ts`, "utf8");
  assert.match(index, /export \{ AiTag, type AiTagProps \} from "\.\/components\/AiTag\.tsx";/);
  const tsx = await readFile(`${DS}/src/components/AiTag.tsx`, "utf8");
  const spark = (await readFile(`${DS}/brand/icons/auto-detect-on.svg`, "utf8")).match(/ d="([^"]+)"/)[1];
  assert.ok(tsx.includes(spark), "auto-detect-on.svg と同じパス");
  for (const v of ['viewBox="0 0 16 16"', 'width="16" height="16"', 'shapeRendering="crispEdges"', 'aria-hidden="true"', 'label = "AI 言い換え"', 'size = "sm"', "showIcon = true"]) assert.ok(tsx.includes(v), v);
});
