# innerface Design System v3.0 仕様書

この文書は `innerface-jp/innerface-design`（`@innerface/design-system` v3.0.0）が提供するトークン、ブランド資産、AI 向け同梱リファレンス、React UI コンポーネント、および Lean 4 形式検品の現行実装仕様をまとめたものです。スライド・動画・ポスター制作は `innerface-jp/innerface-studio` が担い、本書の規則に従います。方針の経緯と上流決定は `innerface-jp/innerface-host` の `wiki/pages/concepts/デザインの規則.md` を参照し、実装の数値・資産・生成手順は本書と `brand.md` を正本とします。

層 B の対話アプリ・公開 LP（`innerface / app`：`innerface.jp` / `app.innerface.jp`）を主役・`:root` 既定とし、無地緑紙 `#F2F7F5` × 単色エメラルド顔料 `#055134` で組みます。層 A の記録・開示境界（`innerface / drive`：`drive.innerface.jp` / `api.innerface.jp`）は無地青紙 `#F3F6FA` × 単色コバルト顔料 `#133F95` へ切り替えます。裏側の分散 E2EE プロトコル仕様（`innerface-protocol` / `protocol.innerface.jp`）は独立維持します。ブランド名は全面小文字の `innerface` に統一します。

## 生成と検証のコマンド

| コマンド | 役割 |
|---|---|
| `npm run build:tokens` | `tokens/tokens.json` から `dist/tokens.css`・`dist/tailwind-theme.css`・`dist/motion-tokens.{ts,js,d.ts}`・`dist/video-tokens.json` の 6 ファイルを生成する |
| `npm run build:icons` | `assets/symbolmark(-a).svg`・`assets/logotypo-yoko(-a).svg`・`brand/masters/` から単色顔料 PNG・ICO・ドットマークを `assets/generated/` へ生成する |
| `npm run build:brand` | F01 `founder_locked` ロゴ 4 体系・独自ソリッドアイコン 17 点（24×24 純ベクター）・`dist/tokens.css`・版画インク粒状／トレペ PNG・v18 標本・OFL 書体サブセットを埋め込んだオフライン単一 HTML ガイド（`brand/index.html`）を生成する |
| `npm run build` | `build:tokens` と `build:icons` のあとに TypeScript の型検査を行う |
| `npm run build-storybook` | `storybook-static/` を出力する（既定は層 B `app`、ツールバーから層 A `drive` へ切替可能） |
| `npm run test:tokens` | `tests/tokens.test.mjs` を実行し、Lean 4 ネイティブ判定器 `check-tokens` と配布物・アイコン生成の再現性を検査する |
| `npm run test:brand` | `tests/brand.test.mjs` を実行し、ブランド生成物の再現性・F01 幾何・HEX 数値判別ルール・大文字表記ゼロを検査する |
| `npm run test:components` | `pretest:components` で `storybook-static/` を再生成したのち、`tests/components.spec.ts` を Playwright（1 ワーカー直列）で実行する |

`dist/` はビルド生成物のため git 追跡しません（`npm install` 時の `prepare` で自動生成されます）。`assets/generated/` と `brand/` の生成物は git 追跡し、同一入力からバイト単位で同じ結果を生成します。

## Lean 4 形式検品（`specs/`）

トークン・静的制約およびロゴ仕様の機械検証は、`specs/` 配下の Lean 4 形式仕様（`sorry`・`admit`・`native_decide` 不使用）とネイティブ実行バイナリで行います。手順の詳細は `specs/README.md` を参照してください。

| パッケージ | 判定バイナリ | 検証対象 |
|---|---|---|
| `specs/logo-spec-lean/` | `check-logo` | シンボル・ワードマーク候補の 13 公理と 15 定理 |
| `specs/tokens-spec-lean/` | `check-tokens` | WCAG コントラスト 30 組と `AiTag` 合成 4 組、Fluid `上限 ÷ 下限 ≤ 2.5`、光学トラッキング 4 段階、角丸 3 値、4 段階モーション、`src/`・`dist/`・`.storybook/` 反スロップ静的走査、v3.0 書体固定と旧資産残存 0（`#F6F6F5`・`.if-foam`・`Newsreader`・`Space Grotesk`・`Dosis`）、独自ソリッドアイコン 17 点（`brand/icons/`・`AiTag.tsx` の 24×24 `geometricPrecision` 統一と `between-space` 廃止）、対外文書のバズワード走査、OKLab 知覚色差（主色間距離 `≥ 0.18` かつ色相角差 `≥ 90°`・危険色距離 `≥ 0.25`・層別紙地 `paperB`/`paperA` の中立性と明度差 `ΔL`） |

## AI 向け同梱リファレンス

| ファイル | 用途 |
|---|---|
| `llms.txt` | v3.0.0 の層 B/A 境界、版画・リソグラフ原則、トークン一覧、書体 5 役、公式部品、禁止事項の索引 |
| `skills/innerface-design-knowledge/SKILL.md` | 層の選び方、質感配分、数値判別ルール、`AiTag` と 3 段階開示、Do / Don't、検証手順 |

## 3 層トークンと層の切り替え

トークンは `tokens/tokens.json`（W3C DTCG）で Primitive → Semantic → Component の 3 層に定義します。v3.0 では層 B（`innerface / app`）と層 A（`innerface / drive`）がそれぞれ独立した無地紙地・主墨・副墨・顔料インク・罫線を持ちます。

### セマンティックトークン（層 B 既定 / 層 A 切替）

| トークン | 層 B（`:root` / `[data-if-layer="b"]`） | 層 A（`[data-if-layer="a"]`） | 役割と基準 |
|---|---|---|---|
| `--if-bg` / `--if-bg-base` | `#F2F7F5` | `#F3F6FA` | 層別の無地基準紙地（全面ノイズ禁止） |
| `--if-bg-surface` | `#F9FCFB` | `#FAFCFF` | 浮きトレペ基準面・入力欄地 |
| `--if-bg-vellum` / `--if-bg-frosted` | `rgba(249, 252, 251, 0.78)` / `rgba(242, 247, 245, 0.80)` | `rgba(250, 252, 255, 0.78)` / `rgba(243, 246, 250, 0.80)` | 境界レイヤー専用トレペ半透明面 |
| `--if-fg` / `--if-contrast-high` | `#0D1F18` | `#0E1A30` | 紙になじむ主墨（15.82:1 / 16.02:1 AAA） |
| `--if-fg-muted` / `--if-contrast-medium` | `#375247` | `#3B4B66` | 補助文字・注釈（7.88:1 / 8.13:1 AAA） |
| `--if-primary` | `#055134` | `#133F95` | 単色顔料インク（紙上 8.69:1 / 8.92:1 AAA、白文字 9.40:1 / 9.67:1 AAA） |
| `--if-primary-hover` / `-active` | `#04412A` / `#03311F` | `#0E3278` / `#0A255B` | 顔料押下段階（白文字 11.70:1〜14.70:1 AAA） |
| `--if-danger` (`-hover` / `-active`) | `#A61E3A` (`#8A1730` / `#6E1125`) | 同左 | 共通危険色・鉱物洋紅（白文字 7.32:1 AAA、紙上 6.75:1+ AA） |
| `--if-border` / `--if-border-strong` | `rgba(5, 81, 52, 0.28)` / `0.62` | `rgba(19, 63, 149, 0.28)` / `0.62` | 顔料 1px ヘアライン罫線 |
| `--if-focus-ring` | `#055134` | `#133F95` | 全部品の `:focus-visible` 輪郭色（`2px solid`） |
| `--if-ai-tag-fg` / `-bg` / `-border` | `#055134` / 9% / 30% | `#133F95` / 9% / 30% | `AiTag`（合成面対比 7.49:1 / 7.67:1 AAA） |

層 B のスコープは `:root`・`.if-layer-b`・`[data-if-layer="b"]`・`[data-layer="b"]`、層 A のスコープは `.if-layer-a`・`[data-if-layer="a"]`・`[data-layer="a"]` です。アプリ全体を切り替えるときは `html` 要素に `data-if-layer` を指定してください。

OKLab 知覚色差は `check-tokens` が整数変換で検証します。層 B 主顔料（`#055134`）と層 A 主顔料（`#133F95`）は OKLab 距離 `0.1860 ≥ 0.18` かつ色相角差 `101.5° ≥ 90°`（内積 `a1*a2 + b1*b2 ≤ 0`）、危険色（`#A61E3A`）は両層主顔料から `0.2592` / `0.2798 ≥ 0.25` 離れています。両層の紙地は `L ≥ 0.96, C ≤ 0.010` の静かなクール紙地であり、主墨との明度差 `ΔL ≥ 0.70`、副墨と `≥ 0.50`、主顔料と `≥ 0.55` を満たします。

### v2.0 から v3.0 への主な変更と廃止項目

| 項目 | v2.0（廃止） | v3.0（現行正本） |
|---|---|---|
| 基準紙地と背景質感 | 暖白 `#F6F6F5` ＋ 8px 泡網目（`GenerativePixelFoam`・`foam.css`） | 層別無地紙地（`#F2F7F5` / `#F3F6FA`）＋インク面の版画粒状＋境界限定トレペ（`.if-vellum`） |
| 既定層と対外名称 | `:root` = 層 A（protocol）、層 B（app） | `:root` = 層 B（`innerface / app`・緑主役）、層 A（`innerface / drive`・青） |
| 公式ロゴ F01 | 2 色グラデ円グリッド版 `V2_br_bold` | 単色顔料 `founder_locked`・水平 `0.00°` 固定・層 B 内向き／層 A 外向き括弧 |
| 書体体系 | `Newsreader` / `Space Grotesk` / `Noto Sans JP` | `Zen Kaku Gothic Antique`（UI・HEX 数値列）・`Shippori Mincho`（見出し）・`Spectral`（副題）・`Xanh Mono`（コード・座標）・本人手書きベクター |
| 危険色 | ローズ `#B82E5E` | 鉱物洋紅 `#A61E3A`（白文字 AAA 7.32:1） |
| 独自アイコン | 16×16 ピクセルアイコン 18 点（`crispEdges`・`between-space` 含む） | 24×24 純ベクターソリッドアイコン 17 点（`geometricPrecision`・`between-space` 廃止・`disclosure-ai` は左半塗り円 ◐） |

### 書体 5 役と数値・HEX 判別ルール

| トークン | 値 | 用途 |
|---|---|---|
| `--if-font-sans` | `"Zen Kaku Gothic Antique", "Hiragino Sans", "Yu Gothic UI", system-ui, sans-serif` | UI 本文・操作ラベル・HEX 数値参照列（`font-variant-numeric: tabular-nums` 併用） |
| `--if-font-editorial` | `"Shippori Mincho", serif` | エディトリアル見出し・中リード |
| `--if-font-subtitle` | `Spectral, serif` | ロゴ副題 `innerface / app`・`innerface / drive` |
| `--if-font-mono` | `"Xanh Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | CSS 変数名・OKLCH・座標・紙厚メタ |

`Xanh Mono` の小サイズでは数字 `3` と `5` の字形が近いため、HEX カラー参照列や WCAG 数値参照列では必ず `--if-font-sans`（`Zen Kaku Gothic Antique`）＋ `font-variant-numeric: tabular-nums` を併用してください。

### 角丸 2 系統・Fluid 尺度・光学トラッキング・4 段階モーション

- **角丸 3 値厳守**：`--if-radius-none`（`0px`：ポスター・印刷物・紙面・情報面・一覧・トレペシート・ダイアログ外枠）、`--if-radius-control`（`8px`：ボタン・入力欄・セグメント・トースト・ポップオーバー）、`--if-radius-pill`（`999px`：余白の単独行動ボタン・`AiTag`）。
- **Fluid 余白・文字**：`--if-space-fluid-{xs,sm,md,lg,xl}` および `--if-text-fluid-{display,h1,h2,body}` はすべて `上限 ÷ 下限 ≤ 2.5` を満たし、200% 拡大時の WCAG 1.4.4 を保証します。
- **光学トラッキング 4 段階**：`--if-tracking-display`（和文 `-0.02em` / `:lang(en)` `-0.03em`）、`--if-tracking-heading`（`-0.015em` / `-0.02em`）、`--if-tracking-body`（`0em`）、`--if-tracking-caption`（`0.02em`、和文最小 13px）。
- **モーション 4 段階**：`--if-motion-duration-{short: 250ms, moderate: 400ms, long: 600ms, very-long: 1200ms}`、イージング 3 種（`base` / `in` / `out`）。`prefers-reduced-motion: reduce` で `1ms` へ縮退します。JS / 動画共通値は `dist/motion-tokens.{ts,js,d.ts}` および `dist/video-tokens.json` へ出力します。

### スライド・印刷向けトークンと 16:9 規格（`tokens/tokens.json`）

- `semantic.{b,a}` に不透明合成値 4 種（`border-opaque` / `border-strong-opaque` / `ai-tag-bg-opaque` / `surface-soft-opaque`：層 B `#B0C9BF` / `#5F907D` / `#DDE8E4` / `#CCDCD6`、層 A `#B4C3DE` / `#6885BB` / `#DFE6F1` / `#CFD9EA`）を定義しています。
- `component.vellum` に透過 PNG トレペ白フィルム濃度 `film-opacity-v{1,2,3}`（`0` / `0.3` / `0.62`）を定義しています。
- `component.icon-grain` に縮小アイコン版画粒状プリセット（`512px` 基準：`edge-blur-px: 1.1`・`edge-noise-sigma: 0.9`・`edge-noise-amp: 0.075`・`edge-smooth-lo/hi: 0.3 / 0.7`・`tooth-dropout: 0.45`・`speck-dropout: 0.8`）を定義しています。
- `component.slide` に 16:9 スライド規格（`960×540pt` / `1920×1080px`・セーフマージン `40pt` / 下限 `36pt`・眉/見出し/罫線/本文/注釈/フッター Y 座標・書体サイズ段階）を定義しています。

## 質感アセットと境界トレーシングペーパー（`.if-vellum`）

`assets/textures/` に事前校正済みシームレス PNG タイルを収録しています（`feTurbulence` 禁止）。

- **インク粒状タイル（256×256）**：`ink_b_grain.png`（層 B 顔料）・`ink_a_grain.png`（層 A 顔料）・`ink_danger_grain.png`（洋紅危険色）・`ink_mono_b_grain.png` / `ink_mono_a_grain.png`（主墨）・`ink_tooth_overlay.png`（押下・ホバー重畳）。インクが乗る塗り面と線にだけ使います。
- **境界トレペタイル（384×384）**：`vellum_sheet_{b,a}_v{1,2,3}.png`。AI 言い換え緩衝シート、3 段階開示の重なり、浮き操作面だけに `.if-vellum`（または `.if-frosted-glass`）として適用し、ページ背景全面には絶対に敷きません。`.if-vellum` は保証不透明度下地 `var(--if-bg-vellum)` と紙肌 PNG タイルを同梱し、`.if-vellum--v{1,2,3}`（`[data-if-vellum="v{1,2,3}"]`）で紙厚とぼかしを切り替えます。`@supports not (backdrop-filter)` 環境では不透明に近い `var(--if-bg-surface)` へフォールバックします。
- **版画ユーティリティ（`src/styles/design-system.css`）**：`.if-rule-print`（印刷罫）・`.if-plate`（0px 版面枠）・`.if-tombo`（四隅トンボ `::after`）・`.if-ink` / `.if-ink--danger`（粒状顔料面）・`.if-num`（`tabular-nums` 数値列）。`.if-switch__thumb` は外向き `box-shadow` を廃し、未選択時は `1px solid var(--if-border)` で視認性を保ちます。
- **高解像度刷版 3 種（`assets/specimens/plates/`）**：`main_visual_plate_{real,llm,dellm}.png`（2380×1142 px・8bit グレースケール濃度版）。

## React コンポーネント（`src/index.ts`）

| 部品 | 仕様と挙動 |
|---|---|
| `AiTag` | 公式ソリッド AI スパーク付きバッジ（24×24 純ベクター・16px 表示・`.if-ai-tag`・角丸 `999px`・`sm`/`md`）。層 B/A に自動追従し、合成背景上で AAA（7:1 以上）を保つ |
| `Button` | `outline` / `primary` / `danger` / `ghost`、`shape="control" \| "pill"`。最小高さ 40px（`sm` 32px・タッチ 44px）、間隔 8px 以上、黒ベタ反転禁止 |
| `ConfirmDangerButton` | 2 段階クリック（400ms 連打抑止・5 秒自動解除・キー長押しリピート防止・フォーカス復帰）。確認待ちは鉱物洋紅アクティブ `#6E1125` |
| `HoldToRevokeButton` | 1.4s linear 長押し失効・途中離脱 180ms 復帰。単独 click は 2 段階確認へフォールバック。`assistiveHint` prop で読み上げヒントを多言語化可 |
| `DisclosureSegmented` | 「渡さない / AIにだけ渡す / 全部伝える」の 3 択。選択面は `clip-path: inset()`、補足文は即時切替、フォーカス輪はトラック外側。Web/App 実装正本は 8px 3 連セグメント（999px 単独開示ピルは Canva スライド抜粋専用） |
| `HairlineList` | 角丸 0・左端揃えの 1px 顔料罫線一覧。6px 状態ドット、注目行ティント、アコーディオン開閉 |
| `UrlTokenStrip` | 上下 1px 顔料罫線の読み取り面（角丸 0）。`onCopy?: (ok: boolean) => void` でコピー成否を通知 |
| `SolidIcon` | 確定 17 点の 24×24 純ベクターソリッドアイコン（`SOLID_ICONS` / `SOLID_ICON_NAMES` は `@innerface/design-system/icons` でも公開） |
| `Tabs` / `Tooltip` / `Popover` / `BottomSheet` / `Toaster` / `Input` / `Switch` | すべて v3.0 層別セマンティックトークン・`var(--if-focus-ring)`・`prefers-reduced-motion` に準拠 |
| `BrandMark` / `BrandMarkOriginal` | v3.0 F01 `founder_locked` 単色ロゴを描画（既定 `layer="b"`、`layer="a"` で外向き括弧・濃コバルトへ切替）。実寸属性付きでレイアウトシフト 0 |
| `AmbientBackdrop` | 管理画面向けの極薄単色スポット滲み（`transform` のみ使用） |

## ブランドガイド（`brand/index.html`）と生成資産

`npm run build:brand` は `brand/guide-template.html` に、v3.0 `dist/tokens.css`、F01 `founder_locked` 単色ロゴ 4 体系と副題付きロックアップ（`innerface / app`・`innerface / drive`）、独自ソリッドアイコン 17 点（24×24 純ベクター）、10 種プロッタ細線、本人手書きベクター標本、v18 3 世界・ポスター標本、インク粒状・トレペ PNG タイル、スライド 16:9 規格標本、および SIL OFL 1.1 書体サブセットをすべて埋め込み、オフライン単一 HTML（`brand/index.html`）を決定的に生成します。実寸 UI Configurator では層 B（app 緑・既定）／層 A（drive 青）、トレペ 3 段階（薄 55g / 標準 80g / 厚 110g）、200% 拡大模擬、フォーカス常時表示、動きの低減、3 段階開示と対面対話トレペ標本、4 段階モーションを 1 ページで検証できます。

公式ロゴ生成物（`brand/generated/logos/` および `assets/generated/`）はすべて `brand/masters/` の純ベクター F01 `founder_locked` から生成します。favicon は層紙地（`#F2F7F5` / `#F3F6FA`）の角丸タイル＋顔料 1px 枠＋単色 F01 シンボルの純ベクターであり、SVG 優先（`?v=6`）と PNG 16/32・ICO を提供します。
