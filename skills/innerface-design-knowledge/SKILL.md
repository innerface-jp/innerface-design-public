---
name: innerface-design-knowledge
description: innerface の画面・LP・スライド・動画を実装またはレビューするときに使う。@innerface/design-system v2.0.0 の層 A/B の選び方、トークン、AI-Tag と 3 段階開示、すりガラスの 3 原則、泡網目のチャネル別規則、3D CG のカメラ規則、Do / Don't、生成と確認のコマンドをまとめる。トークンや色を自分で作りそうになったとき、禁止表現が混ざっていないか確かめたいときにも読む。
---

# innerface-design-knowledge

`innerface-design`（`@innerface/design-system` v2.0.0）を使う AI ワーカー向けの手順です。値の基準は `tokens/tokens.json`、要約は `llms.txt` を参照し、ここにない色・角丸・時間は作らないでください。

## 1. まず層を決める

| 作るもの | 層 | クラス | 主操作 | 空気 × 泡 |
|---|---|---|---|---|
| プロトコル・分散パーソナル DB・api / protocol の LP・技術映像 | A | `.if-layer-a` | コバルト `#1148C8` | ひまわり `#F5B800` × コバルト `#165DFF` |
| 対話アプリ・innerface.jp・デモ映像 | B | `.if-layer-b` | エメラルド `#0F7356` | エメラルド `#128D6B` × ローズ `#E44A7E` |

- 層はクラス 1 個（または `[data-if-layer]`）で切り替えます。部品ごとに色を上書きしません。
- 停止・退出・失効は両層ともローズ `#B82E5E` です。黒ベタの反転ボタンは使いません。
- ブランド名は全面小文字の `innerface` に統一します。
- v1.1 から v2.0 への移行時は層 a/b の配色入れ替え（層 A = コバルト青、層 B = 深エメラルド、`:root` 既定は層 A）に合わせ、`innerface.jp` には `data-if-layer="b"`、`protocol.innerface.jp` には `data-if-layer="a"` を指定します。

### シンボル（公式 F01、公式ロゴパック v4 `V2_br_bold`）

- 原版は `brand/masters/symbol-master.svg` の 1 つです（256×256 の画布、10 個のアポロニウスの接円の弧で構成し右下内側アーチを最大 6.5px 補強した `V2_br_bold`、閉じた 3 次ベジェ 1 本・16 頂点、インクの外接矩形 `25 20.78 231 235.5`）。
- 層 A・層 B・単色墨・白抜き・スタンプとも **同じ正立の形** を使い、上下反転も 180° 回転もしません。層は配色だけで分けます。
  - 層 B: `t = 0.45·nx + 0.55·ny`（左上エメラルド `#46BC98` → 右下ローズ `#F26E9A` / `#E44A7E`、位置 0 / 0.48 / 0.86 / 1）。
  - 層 A: `t = 0.55·nx + 0.45·(1 − ny)`（左下コバルト `#165DFF` / `#4E8DFF` → 右上サンフラワー `#FFDA47` / `#F5B800`、位置 0 / 0.52 / 0.82 / 1）。
- ロゴは静止形（`V2_br_bold`）を基準とし、映像や UI での出現時も輪郭の変形・扇形切り欠き・上下反転・180° 回転は行わず、必要な場合のみ静かな不透明度フェード（`opacity`）で提示します。
- ワードマークは Newsreader（opsz 36、明るい地は wght 500、暗い地の白抜きは wght 470）です。横組みの間隔はシンボルのインク幅の 0.33 倍で、ワードマークは 256 単位で +11 下げて配置しています。
- 自分で反転・着色せず、`brand/generated/logos/` の生成物か `assets/generated/` の PNG を使います。React では `<BrandMark layer="a">`（層 A）/ `layer="b"`（既定、層 B）で切り替えます。
- favicon は地色 `#F6F6F5` の角丸タイル（角丸 22%、32px で `rx="7"`）+ 内側の主墨 12% の 1px 極細枠（`stroke="#141413" stroke-opacity="0.12"`）+ 層の主色の単色純ベクター（層 B = `#0F7356`、層 A = `#1148C8`）です。インクの外接矩形の中心をタイルの中心に合わせ、インクの高さは 32px で 23.0px・16px で 11.6px とします。`brand/generated/logos/favicon-{a,b}.svg` を SVG 優先で置き、`?v=5` を付けます（`<link rel="icon" type="image/svg+xml" href="/favicon-b.svg?v=5">`）。PNG（16 / 32px）と ICO は同じ設計から作った `favicon-{16,32}-{a,b}.png`・`favicon-{a,b}.ico` を使い、粒状原版を縮めた favicon は作りません。

## 2. 媒体 4 軸

背景は 6 章の泡網目 5 チャネルのどれかに当たります。

| 軸 | 背景（6 章のチャネル） | 組み |
|---|---|---|
| LP・スライド | 1 LP（動的）/ 2 スライド（静止） | 1 スライド 1 要点、余白と文字の強弱、枠で囲わない |
| 面談中の全画面 UI | 3 100dvh 対面 UI（層 B の泡 + 中央の楕円ベール） | 単独ボタンは 999px、ドックは 8px |
| コンソール・準備 UI | 4 管理・準備 UI（無彩色 `#F6F6F5` + 極薄のスポット滲み） | 8px リズム、1px 罫線、角丸 3 種 |
| 印刷 | 5 印刷・学内ポスター（ZOOM 1.15・blur 1.5px） | 本文 9.5pt 以上 |

## 3. トークン早見表

| 用途 | 変数 | 値 |
|---|---|---|
| 地 / 面 / すりガラス | `--if-bg-base` / `--if-bg-surface` / `--if-bg-frosted` | `#F6F6F5` / `#FFFFFF` / `rgba(246,246,245,0.78)` |
| 文字の強さ | `--if-contrast-high` / `--if-contrast-medium` | `#141413`（7:1 以上）/ `#4C4A45`（AAA 8.18:1） |
| 区切り線 | `--if-contrast-low` | `rgba(20,20,19,0.14)` の 1px |
| フォーカス輪 | `--if-focus-ring` | 層 A `#1148C8` / 層 B `#0F7356`。全部品の `:focus-visible` が `outline: 2px solid var(--if-focus-ring)` + `offset: 2px` |
| 角丸 | `--if-radius-none` / `-control` / `-pill` | `0` / `8px` / `999px` のみ |
| Fluid 余白 | `--if-space-fluid-xs`〜`-xl` | `clamp()`（rem + vw） |
| Fluid 文字 | `--if-text-fluid-display` / `-h1` / `-h2` / `-body` | `clamp()`（rem + vw。上限 ÷ 下限 ≤ 2.5 のため 200% 拡大で WCAG 1.4.4 を満たす。h2 は 1440px で 30px、body は 17px） |
| 光学トラッキング | `--if-tracking-display` / `-heading` / `-body` / `-caption` | 和文既定 `-0.02em`（40px+）/ `-0.015em`（22–36px）/ `0em`（14–16px）/ `0.02em`（11–13px、和文は 13px 以上）。`:lang(en)` では display `-0.03em`・heading `-0.02em`（`-display-latin` / `-heading-latin`）へ自動切替 |
| モーション | `--if-motion-duration-short` / `-moderate` / `-long` / `-very-long` | 250 / 400 / 600 / 1200ms（`dist/tokens.css` が reduce で 4 段とも 1ms に縮める。既存部品の `--if-dur-*` は `design-system.css` の reduce 規則で止まる） |
| イージング | `--if-motion-easing-base` / `-in` / `-out` | `(0.25,0.1,0.25,1)` / `(0.42,0,1,1)` / `(0.23,1,0.32,1)` |

文字間隔は文字が大きいほど詰め、小さいほどわずかに開く 4 段階トークンから選びます。和文は `"palt" 1` 併用時に画数の多い漢字が潰れない `-0.02em` を上限とし、`Newsreader` ワードマーク（`-0.02em` 固定）と `tabular-nums` の数値列・タイマー（`0em` 基本）は別扱いにします。

JS では `motion.scale.duration` と `motion.scale.easing`（`@innerface/design-system/motion-tokens`）を参照します。部品の判定タイマー（`motion.duration.hold` など）は別用途のため変更しません。

動画（Python / JS）は `dist/video-tokens.json`（`@innerface/design-system/video-tokens`）から層の色・ロゴのグラデとファイル・4 段階モーション・30fps と画面寸法を読みます。値を手で写さないでください。Node の ESM では `import t from "@innerface/design-system/video-tokens" with { type: "json" };` と書きます。

## 4. AI-Tag と 3 段階開示

- 本人の言葉と AI の文を見た目で分けます。AI が言い換え・補足・参照した文には必ず `AiTag` を付けます。

```tsx
import { AiTag, DisclosureSegmented } from "@innerface/design-system";

<p><AiTag label="AI 言い換え" /> 仕事の量について、少し相談したいそうです。</p>
<DisclosureSegmented aria-label="相手に渡す範囲" options={[
  { value: "none", label: "渡さない", note: "相手には何も届きません。" },
  { value: "ai", label: "AI にだけ渡す", note: "原文は AI だけが読み、相手には言い換えだけが届きます。" },
  { value: "all", label: "全部伝える", note: "原文をそのまま見せます。" },
]} />
```

- 「AI にだけ渡す」では原文を相手側に出さず、言い換えは 1 文に絞ります。
- `AiTag` は見た目のバッジなので、読み上げでは続く文との関係が伝わりません。続く文を包む要素に `aria-describedby` でタグを結ぶか、文頭に `<span className="if-visually-hidden">AI による言い換え:</span>` を置きます。
- 補足文はフェードも遅延も入れず即時に切り替えます。

## 5. すりガラスの 3 原則（`.if-frosted-glass`）

1. ニュートラル色だけを使います。色付きのガラスにはしません。
2. 高コントラストの背景に浮かぶ操作（ツールバー・ドック）だけに限定します。
3. 大面積のパネル・情報カード・画面全体には使いません。動き続ける `<canvas>` の上に `backdrop-filter` を置かず、泡の上は `foam.css` の直接合成を使います。

## 6. 泡網目のチャネル別規則（5 チャネル）

1. LP（動的）: CELL 8px・ZOOM 1.5・約 20fps、blur 4px + 白ベール 0.36 + 粒状 0.22。reduce でフレーム 0 に止めます。
2. スライド（静止）: 4 層の静止フレーム 0（240×135 格子）。図が主役の枚は泡の不透明度 0.22–0.36（密度は corner / band / column / full）。
3. 100dvh 対面 UI（`app.innerface.jp` のライブ対話画面）: 層 B の全面 100dvh 泡（約 12fps、reduce で静止）+ 中央の楕円ベール（文字コントラスト 12:1 以上）。
4. 管理・準備 UI（システム UI: `app.innerface.jp` / `api.innerface.jp`）: 無彩色の UI が主役 + 極薄のスポット滲み（`AmbientBackdrop`）だけ。対面 UI を除き、全面のすりガラス板・濃い全面網目は置きません。
5. 印刷・学内ポスター: CELL 8px・ZOOM 1.15・blur 1.5px・静止フレーム 0。
- 描画は `src/foam/pixel-foam-core.js` を使い、自前の泡は書きません。

## 7. 3D CG・映像

- UI と作用が主役です。端末やカメラを動かすためだけに動かしません。
- 手ブレ・微小な揺れ・滑るカーソル追従・派手な 3D 煽り回転・暗いネオン調は禁止です。三脚固定を基本とし、寄りは真っすぐ穏やかに 1〜2 回までとします。
- 無印のアルミ端末と明るいスタジオ光を使います。Web 3D は reduce で静止構図にします。
- 層 B は俯瞰の固定構図 + 正面固定の UI インサート、層 A は 4 層ガラススラブ展開 + 低速ターンテーブルまたは正投影を標準とします。

## 8. Do / Don't チェックリスト

- [ ] 色・角丸・時間はすべてトークン（`var(--if-*)`）から引いた
- [ ] 角丸は 0 / 8px / 999px だけ
- [ ] `transition` にプロパティ名を書いた（`all` を使っていない）
- [ ] 左端の色帯（`border-left` 2〜9px）、うねる有機四角枠、角丸の影付きカード、入れ子の箱がない
- [ ] 主操作は層の主色、停止はローズ。黒ベタ反転なし
- [ ] AI の文に AI-Tag が付き、秘密のメモ原文が相手側に出ていない
- [ ] すりガラスは小さな浮く操作だけ
- [ ] 文字のコントラスト 4.5:1 以上、フォーカス輪が見える、ボタン間隔 8px 以上
- [ ] `prefers-reduced-motion` で動きが止まる
- [ ] 200% 拡大と 320px 幅で横にはみ出さない
- [ ] ブランド名は小文字の `innerface`

## 9. 生成と確認

```sh
npm run build:tokens   # tokens.json → dist/
npm run build          # トークン + アイコン + 型検査
npm run build:brand    # brand/index.html(DESIGN.md・brand.md・トークン・テンプレを変えたら必ず)
npm run test:tokens    # 生成物の再現性・WCAG・反スロップ静的検査
npm run test:brand     # ブランドガイドの再現性・小文字表記
```

見た目は `brand/index.html` を `file://` で開き、「実寸 Configurator」で層・200%・フォーカス輪・モーション・泡を切り替えて確かめます。
