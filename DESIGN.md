# innerface Design System v2.0 仕様書

この文書は `innerface-jp/innerface-design-public`（v2.0.0）が公開するデザイントークン、ブランド資産、UI コンポーネント仕様、3D CG・泡網目・スライド造形の基準をまとめた仕様書です。ブランド規則は `brand.md`、詳細な数値・資産・設計仕様はこの `DESIGN.md`、インタラクティブな実寸標本は公開ブランドガイド（`https://innerface-jp.github.io/innerface-design-public/` / `brand/index.html`）を参照してください。

層 A の分散パーソナル DB・プロトコル領域（`api.innerface.jp` / `protocol.innerface.jp`）はコバルト青 × ひまわりゴールド、層 B の対話 UI・公開 LP・印刷ポスター（`app.innerface.jp` / `innerface.jp`）はエメラルド × ローズを使い、共通のトークンとアイコン資産で見た目を揃える構成です。ブランド名は全面小文字の `innerface` に統一します。

## AI・機械可読リファレンス

トークン名の誤用や禁止表現の混入を防ぐため、ルートに機械可読の要約ファイル `llms.txt` と W3C DTCG 形式のトークン定義 `tokens/tokens.json` を収録しています。

| ファイル | 用途 |
|---|---|
| `llms.txt` | ブランド表記、層 A / 層 B の境界、トークン一覧、公式部品仕様、すりガラス 3 原則、泡網目のチャネル別規則、3D CG 制御規則、禁止事項を 1 枚に要約した索引 |
| `tokens/tokens.json` | Primitive・Semantic・Component の 3 層トークン定義とコントラスト基準ペア |
| `brand/index.html` | 外部依存なしで単体閲覧できるオフラインブランドガイド（公開 URL: `https://innerface-jp.github.io/innerface-design-public/`） |

## 3 層トークンと層の切り替え

トークンは `tokens/tokens.json` に W3C DTCG 形式で定義し、役割を 3 層に分けています。Primitive 層（`--if-p-*`）は色、書体、8px 刻みの固定余白（`--if-space-*`）、Fluid 余白（`--if-space-fluid-*`）、Fluid 書体寸法（`--if-text-fluid-*`）、光学トラッキング（`--if-tracking-*`）、角丸、イージング、時間、スプリングの原値です。Semantic 層は意味とコントラスト段階ごとの対応付けを行い、Component 層（`--if-c-*`）はボタンの高さや余白、一覧の状態ドット、泡網目のぼかし量など部品固有の値を持ちます。

### コントラスト段階ベースセマンティックトークンと 2 層切替クラス

番号スケールに頼らず、面階層と文字コントラストの基準を直接表すトークンを Semantic 層へ定義しています。従来の `--if-bg`・`--if-fg`・`--if-fg-muted`・`--if-border` も後方互換のためすべて維持しています。

| トークン | 値（層 A / 層 B） | 役割と基準 |
|---|---|---|
| `--if-bg-base` | `#F6F6F5` | 全媒体の基本地色 |
| `--if-bg-surface` | `#FFFFFF` | 操作面や段差を示すニュートラル面 |
| `--if-bg-frosted` | `rgba(246, 246, 245, 0.78)` | すりガラス用のニュートラル半透明面（`backdrop-filter` 併用） |
| `--if-contrast-high` | `#141413` | 主墨。`--if-bg-base` 上で 17.1:1（AAA、7:1 以上） |
| `--if-contrast-medium` | `#4C4A45` | 補助文字・補足。`--if-bg-base` 上で AAA 8.18:1 |
| `--if-contrast-low` | `rgba(20, 20, 19, 0.14)` | 1px ヘアライン罫線と区切り |
| `--if-focus-ring` | 層 A `#1148C8` / 層 B `#0F7356` | 層に連動するフォーカス輪郭色（全部品の `:focus-visible` が参照） |
| `--if-ai-tag-fg` | 層 A `#1148C8` / 層 B `#0D6E53` | `AiTag` の文字とアイコン色（`--if-bg-base` / `--if-bg-surface` 上で 4.5:1 以上） |
| `--if-ai-tag-bg` | 層 A 青 9% / 層 B 緑 9% | `AiTag` の淡い背景ティント |
| `--if-ai-tag-border` | 層 A 青 28% / 層 B 緑 28% | `AiTag` の 1px 枠線 |

層 A のスコープは `:root`・`[data-if-layer="a"]`・`.if-layer-a`・`[data-layer="a"]`、層 B のスコープは `[data-if-layer="b"]`・`.if-layer-b`・`[data-layer="b"]` です。どちらも `color-scheme: light` を宣言しています。スコープクラスまたは属性を 1 つ切り替えるだけで、主アクション、反転ボタン、全部品のフォーカス輪（`var(--if-focus-ring)`）、`AiTag` 色、背景の空気グラデと泡網目が破綻なく切り替わります。ツールチップやシートを Portal で `body` 直下へ描画する構成では、アプリ全体の層を切り替えるときに `html` 要素へ属性またはクラスを付けてください。文字色と地色の全 24 組および `AiTag` 合成面のコントラスト比は、AA（4.5:1）または AAA（7:1）を満たす設計です。

2 層の取り違えを防ぐため、OKLab 色空間でも知覚色差の基準を設けています。層 B と層 A のアクセント 6 役（`primary`・`accent-text`・`air-strong`・`air-soft`・`foam-main`・`foam-light`）の全 36 組は OKLab 距離 0.15 以上（主色どうしは 0.20 以上。実測の最小は 0.182、主色どうしは 0.240）、全アクセントは彩度 0.07 以上です。`--if-bg-base`・`--if-bg-surface` と `--if-contrast-high` の明度差 `ΔL` は 0.70 以上、`--if-contrast-medium` とは 0.50 以上です。

### v1.1 から v2.0 への移行

v1.1 から v2.0 へ移行するときは、層 `a` と層 `b` の配色入れ替えに注意してください（層 A＝コバルト青 × ひまわりゴールド、層 B＝深エメラルド × ローズ、`:root` 既定は層 A）。`innerface.jp` と対話アプリには `data-if-layer="b"`、`protocol.innerface.jp` とプロトコル管理画面には `data-if-layer="a"` を指定します。

### 角丸 3 トークン

角丸は次の 3 種類だけを使います。これ以外の角丸値は採用しません。

| トークン | 値 | 用途 |
|---|---|---|
| `--if-radius-none` | `0px` | 情報面、表、一覧、URL 確認帯、シート外枠 |
| `--if-radius-control` | `8px` | 並べて置くボタン、入力欄、セグメント、トースト、ポップオーバー、すりガラス操作バー |
| `--if-radius-pill` | `999px` | 余白に単体で置く操作（LP の CTA、コピー、ログイン等）、`AiTag` |

### 4 段階モーション時間トークンと 3 種のイージング

細かな個別時間トークン（`--if-dur-*`）に加えて、UI 全体で迷わず選べる 4 段階の時間トークンと 3 種のイージングを定義しています。

| トークン | 値 | 用途 |
|---|---|---|
| `--if-motion-duration-short` | `250ms` | ボタン、トグル、ポップオーバー |
| `--if-motion-duration-moderate` | `400ms` | モーダル、パネル切替 |
| `--if-motion-duration-long` | `600ms` | 通知、フライアウト |
| `--if-motion-duration-very-long` | `1200ms` | ローダー、スケルトン |
| `--if-motion-easing-base` | `cubic-bezier(0.25, 0.1, 0.25, 1)` | 標準的な状態遷移 |
| `--if-motion-easing-in` | `cubic-bezier(0.42, 0, 1, 1)` | 画面外へ退く動き |
| `--if-motion-easing-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | 画面へ現れる動き |

`@media (prefers-reduced-motion: reduce)` 環境では、4 段階モーション時間トークン（`--if-motion-duration-short` 〜 `very-long`）を `1ms` へ縮退させ、部品の `--if-dur-*` 遷移・泡の連続描画・長押しの塗りアニメーションも停止します。長押し 1.4s と確認待ち 400ms / 5 秒の判定はタイマーで行うため、操作上の安全条件は変わりません。

### ロゴの提示と静止原則

ロゴは静止形（`V2_br_bold`）を正本とし、専用の変形アニメーションやモーションマークは使いません。映像や UI での出現・切替時も、輪郭の変形・扇形切り欠き・上下反転・180° 回転は行わず、必要な場合のみ静かな不透明度フェード（`opacity`）で提示します。`prefers-reduced-motion: reduce` 環境ではフェードも即座に完了させます。

### 動画・映像制作の共通基準

動画・デモ映像でも `tokens/tokens.json` と `brand/generated/manifest.json` に定義された色・モーション・比率・ロゴ資産を共通基準とします。

| 項目 | 基準値 |
|---|---|
| ブランド表記・比率 | 小文字の `innerface`、クリアスペース比 `0.5`、横組みの間隔比 `0.33`（シンボルのインク幅が基準） |
| シンボル基準 | `F01`（`V2_br_bold`）、原版 `brand/masters/symbol-master.svg`（viewBox `0 0 256 256`、インクの外接矩形 `25 20.78 231 235.5`）、正立（上下反転・180° 回転禁止） |
| 層別配色とロゴ資産 | 層 A・層 B の Semantic 色、ロゴのグラデーション定義（`brand/generated/manifest.json`）、`brand/generated/logos/` および `assets/` の各ロゴファイル |
| 映像既定値 | 30fps、横動画 `1920×1080`、ショート `1080×1920`、CG カメラ規則 `tripod-fixed-subtle-zoom-1.15` |

### Fluid Spacing と Fluid Typography（`clamp()`）

固定ブレイクポイントに頼らず、スマホ（360px）から PC ワイド（1440px）まで滑らかに伸縮させるため、`rem` と `vw` を組み合わせた `clamp()` トークンを提供します。上限 ÷ 下限を 2.5 以下へ抑えているため、200% 拡大時にも WCAG 1.4.4 を満たします。

| トークン | 値 | 目安（360px → 1440px） |
|---|---|---|
| `--if-space-fluid-xs` | `clamp(0.5rem, 0.42rem + 0.37vw, 0.75rem)` | `8px` → `12px` |
| `--if-space-fluid-sm` | `clamp(0.75rem, 0.67rem + 0.37vw, 1rem)` | `12px` → `16px` |
| `--if-space-fluid-md` | `clamp(1rem, 0.83rem + 0.74vw, 1.5rem)` | `16px` → `24px` |
| `--if-space-fluid-lg` | `clamp(1.5rem, 1.17rem + 1.48vw, 2.5rem)` | `24px` → `40px` |
| `--if-space-fluid-xl` | `clamp(2rem, 1.33rem + 2.96vw, 4rem)` | `32px` → `64px` |
| `--if-text-fluid-display` | `clamp(2rem, 1.33rem + 2.96vw, 3.5rem)` | `32px` → `56px` |
| `--if-text-fluid-h1` | `clamp(1.625rem, 1.25rem + 1.67vw, 2.5rem)` | `26px` → `40px` |
| `--if-text-fluid-h2` | `clamp(1.25rem, 1.04rem + 0.93vw, 1.875rem)` | `20px` → `30px` |
| `--if-text-fluid-body` | `clamp(0.9375rem, 0.89rem + 0.19vw, 1.0625rem)` | `15px` → `17px` |

### 光学トラッキング 4 段階トークン

文字が大きくなるほど字間が間延びして見え、小さくなるほど詰まって読める視覚特性に合わせ、`letter-spacing` を 4 段階のトークンとして定義しています。和文と和欧混植では `font-feature-settings: "palt" 1` で仮名や約物の余白を詰めるため、それ以上に字間を詰めすぎると画数の多い漢字同士が接触しやすくなります。このため既定（和文・`:lang(ja)`）の大見出しは上限を `-0.02em` に留める設計です。欧文要素（`:lang(en)`）では `--if-tracking-display` と `--if-tracking-heading` を `--if-tracking-display-latin`（`-0.03em`）と `--if-tracking-heading-latin`（`-0.02em`）へ切り替え、`:lang(ja)` の子要素では和文値へ戻します。

| トークン | 既定（和文・`:lang(ja)`） | 欧文（`:lang(en)`） | 欧文個別トークン | 目安と用途 |
|---|---|---|---|---|
| `--if-tracking-display` | `-0.02em` | `-0.03em` | `--if-tracking-display-latin` | 40px 以上。LP ヒーローなどの大見出し |
| `--if-tracking-heading` | `-0.015em` | `-0.02em` | `--if-tracking-heading-latin` | 22〜36px。節見出し、コンソール見出し、対面中央の大文字 |
| `--if-tracking-body` | `0em` | `0em` | 共通 | 14〜16px。UI 本文（読みやすさを優先して詰めない） |
| `--if-tracking-caption` | `0.02em` | `0.02em` | 共通 | 11〜13px。補足、バッジ、小ラベル（和文の補助文字は 13px 以上） |

ロゴタイプの `--if-font-brand`（`Newsreader` ワードマーク）はサイズによらず `opsz 36`・字間 `-0.02em` 固定とし、`--if-tracking-display` の欧文値（`-0.03em`）は適用しません。等幅数字（`font-variant-numeric: tabular-nums`）で桁を揃える数値列、金額、タイマーは字間 `0em`（`--if-tracking-body`）を基本とします。

## すりガラス（`.if-frosted-glass`）と厳格 3 原則

すりガラス表現（`.if-frosted-glass`）は、`--if-bg-frosted` に `backdrop-filter: blur(12px) saturate(140%)` と `1px solid var(--if-contrast-low)` を組み合わせ、`@supports not (backdrop-filter)` 環境では不透明に近い `rgba(246, 246, 245, 0.96)` へフォールバックします。乱用を防ぐため、次の 3 原則を必ず守ってください。

| 原則 | 基準 |
|---|---|
| 1. ニュートラル色のみ | 塗りは `#F6F6F5` ベースのニュートラル半透明に限る。青や緑の色ベタすりガラスは使わない |
| 2. フローティング操作に限定 | コントラストが強い静止背景の上に浮く下部ツールバーや操作オーバーレイだけへ使う |
| 3. 大面積パネルへの乱用禁止 | 画面全体や本文カード全面へ敷かない。動き続ける `<canvas>` の上にも重ねない（動的泡には 4 層合成を使う） |

## 禁止している造形と Do / Don't 対比

静かで迷いのない設計を守るため、一覧・トースト・枠の左端に付ける色付きの縦帯（`border-left` の 2〜9px 帯）、番号付きの大文字英語キッカー、ヘッダーに並べる飾り用のメタピル、枠の中に枠を重ねる入れ子カード、黒ベタの反転ボタン、`transition: all`（プロパティ省略を含む）、テキストや要素を囲う引き伸ばしたうねり有機四角枠（`.if-org-cell` の横長カード利用等）や角丸シャドウカード、スライドでの長文段落や余計な注釈、および先頭大文字のブランド表記は採用しません。

対外コピーでは空疎な英語バズワード（`revolutionary`・`game-changing`・`seamless`・`disruptive`・`synergy` など）や誇張の禁止表現（`圧倒的`・`革新的`・`業界初` など）を使いません。

迷いやすい 4 つの場面についてはブランドガイド（`brand/index.html`）の実寸比較と合わせて次の Do / Don't を基準にします。

| 観点 | Do（良い例） | Don't（悪い例） |
|---|---|---|
| 1. 枠と階層 | 余白、1px ヘアライン、文字の強弱で情報を整理する | 有機うねり四角枠、角丸シャドウカードの入れ子、左端 3px 縦帯を使う |
| 2. AI 仲介の境界 | `AiTag` を付けた言い換え 1 文だけを相手へ届け、秘密メモの原文は隠す | 本人発言と区別できない AI 文を混ぜたり、秘密メモの原文をそのまま出したりする |
| 3. すりガラスの用途 | 高コントラストな静止背景に浮かぶ小さな操作バーだけに使う | 画面全体や長文カード全面へすりガラスを敷き、背後の模様で可読性を落とす |
| 4. 3D CG とカメラ制御 | 三脚固定と正面の UI モックで作用を明確に見せ、無印アルミと明るいスタジオ光を使う | 手ブレ、カーソル追従、端末の派手な 3D 煽り回転、暗いネオン調の演出を入れる |

## UI コンポーネント仕様

| 部品 | 仕様と挙動 |
|---|---|
| `AiTag` | 本人の発言・メモと AI が生成した言い換え・補足を瞬時に区別する公式バッジ（`.if-ai-tag`）。公式 16px ピクセル AI スパークアイコン（`auto-detect-on`）を備え、`size="sm" \| "md"`（和文 13px / 14px）、`label`（例: `AI 言い換え` / `AI 補足` / `AI 参照`）、角丸 `999px` で層 A / 層 B へ自動追従し、合成背景上で 4.5:1 以上を保つ。続く本文へ支援技術から関係を伝えるときは `aria-describedby` または `.if-visually-hidden` の接頭辞（例: `AI による言い換え:`）を添える |
| `Button` | `outline` / `primary` / `danger` / `ghost` の 4 種、`shape` は `control`（8px）か `pill`（999px）。押下時に `scale(0.97)`。ホバーは `(hover: hover) and (pointer: fine)` 端末のみ。リンク用途では `<a>` として描画する |
| `ConfirmDangerButton` | 1 回目の押下で確認待ちへ遷移し、直後 400ms は連打を無視して 5 秒以内の 2 回目で実行する。キー長押しのリピートでは進まない。キャンセルまたは時間切れ時は主ボタンへフォーカスを戻す |
| `HoldToRevokeButton` | 左クリックまたは Space / Enter を 1.4s（linear）押し続けると失効を実行する。途中で離すか領域外へ出ると 180ms（ease-out）で戻る。スクリーンリーダーや音声操作から直接 `click` が届いた場合は 2 段階確認へフォールバックする |
| `DisclosureSegmented` | 「渡さない / AIにだけ渡す / 全部伝える」の 3 択。選択面は複製レイヤーを `clip-path: inset()`（240ms）で切り出し、矢印キーでも選べる。画面幅 360px 以下では余白と文字サイズを詰め、フォーカスリングはトラック外側へ描く |
| `HairlineList` | 角丸 0・左端揃えの 1px 罫線一覧。状態は 6px ドット（塗り＝有効、中抜き＝保留、ローズ＝失効、灰＝渡さない）で表し、注目行だけ `::before` で淡い地色を敷く。詳細がある場合は行が開閉する |
| `UrlTokenStrip` | 箱や左帯を付けず上下の 1px 罫線だけで URL を示す。`&t=...` の断片だけを淡く強調し、コピーボタンは折り返さない |
| `Tabs` | 390px 幅でも 1 行に収め、下線を滑らかに移動させる。横スクロール時のクリップを避けるためフォーカスリングはタブ内側へ描く |
| `Tooltip` | トリガー・吹き出しとも 1 行固定。初回は 300ms 待機し、連続して隣のトリガーへ移った場合は待機とアニメーションを省いて即時に開く |
| `Popover` | トリガー側の `transform-origin` から `scale(0.94)` → `1` で開閉する（開き 160ms、閉じ 110ms）。既定の `aria-label` は「メニュー」 |
| `BottomSheet` | 開閉中と閉じアニメの 380ms だけマウントし、閉じ終えたら DOM から外す。指の動きに 1:1 で追従し、下方向 0.5px/ms 超のフリックまたは高さ 30% 以上の引き下げで閉じる |
| `Toaster` / 通知 | 地色 `#F6F6F5`、1px 枠、角丸 8px、16px アイコン。左の色帯は付けず、必要な通知だけに「元に戻す」を添える |
| `Input` / `Switch` | 入力欄は角丸 8px でフォーカス時に主墨の輪郭線を出す。スイッチは 999px のトラックを使う |
| `BrandMark` | `lockup="horizontal" \| "stacked" \| "symbol"`。`horizontal` は横置きロゴを高さ `size` で、`stacked` と `symbol` はシンボルを描く。層 B（既定）は `logotypo-yoko.png`・`symbolmark.png`、層 A は `logotypo-yoko-a.png`・`symbolmark-a.png`（形は同じ正立） |
| `AmbientBackdrop` | システム UI 向けの薄い滲み。ポインタへ緩やかに追従し、アニメーションには `transform` だけを使う |
| `GenerativePixelFoam` | LP とスライドで共有する 4 層合成のドット泡網目。詳細は次節を参照 |

### ボタン寸法と余白

| 種類 | 最小高さ | 上下 / 左右余白 | トークン |
|---|---|---|---|
| 標準 | `40px` | `8px` / `16px` | `--if-c-button-min-height`、`--if-c-button-padding-y`、`--if-c-button-padding-x` |
| カプセル型 | `40px` | `8px` / `24px` | `--if-c-button-padding-pill-x` |
| 一覧・表内の小型 | `32px` | `4px` / `12px` | `--if-c-button-min-height-sm`、`--if-c-button-padding-sm-y`、`--if-c-button-padding-sm-x` |
| タッチ端末（`pointer: coarse`） | `44px` | 標準と同じ | `--if-c-button-min-height-touch` |

並べるボタン同士の間隔は `--if-c-button-group-gap`（`8px`）以上を保ちます。フォーカスリングは `outline: 2px`・`outline-offset: 2px` の 1 本に統一しており、枠外への張り出しが 4px のため、8px 間隔を守れば隣のボタンと重なりません。

## 泡網目（生成ボロノイ・ピクセル泡）のチャネル別ルール

動く `<canvas>` の上に `backdrop-filter` を重ねると iOS Safari で描画が停止して見えるため、`backdrop-filter` を使わない 4 層直接合成を標準仕様にします。2 層配色は層 B がエメラルド空気（`#128D6B` / `#46BC98`）× ローズ泡（`#E44A7E` / `#F79AB8`）、層 A がサンフラワー空気（`#F5B800` / `#FFDA47`）× コバルト泡（`#165DFF` / `#86AEFF`）です。

| チャネル | 使い分けと基準値 |
|---|---|
| 1. LP（動的） | 8px 格子のピクセル泡、`ZOOM = 1.5`、目安 20fps、canvas へ `blur(4px)` ＋ 白半透明ベール `rgba(246, 246, 245, 0.36)` ＋ 128×128 純白黒粒状（`opacity: 0.22`）。画面外と `prefers-reduced-motion: reduce` ではフレーム 0 で静止する |
| 2. スライド（静止） | 4 層の静止ピクセル泡（フレーム 0・`240×135` 格子固定）。図解が主役の枚は泡の不透明度を `0.22〜0.36` へ抑える。画面密度は `corner` / `band` / `column` / `full` の発想で整理する |
| 3. 100dvh 対面 UI（ライブ対話画面） | 対話クライアント（`app.innerface.jp`）の対面画面では層 B の全面 `100dvh` 泡（約 12fps、`prefers-reduced-motion` で静止）に中央楕円ベール（12:1 以上）を重ねる |
| 4. 管理・準備 UI（システム UI・対面 UI を除く） | `app.innerface.jp` / `api.innerface.jp` では無彩色の部品を主役とし、主張しない極薄スポット滲み（`AmbientBackdrop`）だけに留める。全面のすりガラス板や濃い全面網目は置かない |
| 5. 印刷・学内ポスター | 8px 格子を保ったまま `ZOOM = 1.15`・`blur(1.5px)` の静止フレーム 0 とし、紙の上でも 2 階調のピクセル段差をくっきり残す |

| z-index | 4 層合成の役割 |
|---|---|
| `0` | 空気グラデ（静的な CSS `radial-gradient`）。直近の層スコープ（`[data-if-layer]` / `.if-layer-*` / `[data-layer]`）から `--if-foam-air` を継承する |
| `1` | 8px 格子の低解像度泡網目を 4 倍へニアレスト拡大した `<canvas>`。canvas 自体に `filter: blur(4px)` を掛ける（`inset: -12px`・`translateZ(0)`） |
| `2` | 静的な白ベール `rgba(246, 246, 245, 0.36)` |
| `3` | 起動時に 1 回だけ生成する 128×128 の白黒ノイズタイル（`opacity: 0.22`・`mix-blend-mode: overlay`） |

## 3D CG と映像モーション制御ルール

動画、デモ映像、Web 3D では「端末やカメラを動かすこと」を目的にせず、UI やモックを通して何がどう作用するかが一目で伝わる表現を最優先にします。カメラ酔いを起こす手ブレ、微小な揺れ、テキストカーソルへの滑るような過剰追従、端末の派手な 3D 煽り回転は全面禁止です。構図は三脚固定を基本とし、寄る場合も意図的な直線移動を 1〜2 回までに抑えます。ハードウェアは無印アルミ端末（ロゴや特定メーカーの商標要素ゼロ）、照明は明るいウォームテック・スタジオ照明とし、暗いネオン調やサイバーパンク調は採りません。Web 3D は `prefers-reduced-motion: reduce` 環境で静止構図へ縮退させます。

| 層 | 3D CG・映像の標準構成 |
|---|---|
| 層 B（対話アプリ・デモ動画・`innerface.jp`） | 人物の距離感と UI の作用を伝えるため、俯瞰または引きの三脚固定構図（エメラルド × ローズの人物表現）に、正面・固定・鮮明な UI モックインサートと画面内部への穏やかな寄り遷移を組み合わせる |
| 層 A（プロトコル・`protocol.innerface.jp`・技術映像） | データ分離と 3 段階境界を示すため、4 層光学ガラススラブ（コバルト × サンフラワー）の層展開と、落ち着いた低速ターンテーブルまたは正投影ベースの無印アルミ端末を標準とする |

## 実寸インタラクティブ Configurator（`brand/index.html`）

`brand/index.html`（および公開ページ `https://innerface-jp.github.io/innerface-design-public/`）は、外部 CDN やフレームワークに依存せず単体で動くブランドガイドです。ガイド内の「実寸 Configurator」と「すりガラスと Do / Don't」の 2 節では、層 B / 層 A の切替（サイドバーロゴやヒーローとも連動）、3 段階開示ピル（`clip-path` 切替と補足文の即時更新）と `AiTag` の連携、「拡大 200% を模擬（WCAG 2.2 AA）」（実ブラウザの 200% に当たる 720px 幅でも同じ `@container` 縦積みになる）、キーボードフォーカス輪の可視化、4 段階モーション（250 / 400 / 600 / 1200ms と `base` / `in` / `out`、`prefers-reduced-motion` 模擬）の実演、層連動の泡網目プレビュー、層連動の静止泡背景によるすりガラス標本、および Do / Don't 4 組を 1 ページで確認できます。

## ブランド資産と生成アイコン

公式シンボル F01（公式ロゴパック v4、2026-12-10 確定）は、10 個のアポロニウスの接円の弧で輪郭を組み、右下内側のアーチを最大 6.5px 補強した円グリッド版 `V2_br_bold` です（最大 G1 角度差 `0.003°`、縦横比 95%・面密度 40%）。1 つの純ベクター原版 `brand/masters/symbol-master.svg`（256×256 の画布、閉じた 3 次ベジェ 1 本・16 頂点、インクの外接矩形を `data-ink-box="25 20.78 231 235.5"` で宣言）を、層 A・層 B・単色とも正立のまま使います。上下反転・回転はしません。層 B（`innerface.jp` / `app.innerface.jp`）はエメラルド×ローズを `t = 0.45·nx + 0.55·ny`、層 A（`protocol.innerface.jp` / `api.innerface.jp`）はコバルト×サンフラワーを `t = 0.55·nx + 0.45·(1 − ny)` で掛けます（nx・ny はインクの外接矩形で正規化した座標）。白抜きは約 0.55（面積比 3.0%）細らせた `symbol-white-master.svg`・`wordmark-white-master.svg` から作ります。ワードマークは Newsreader（opsz 36、明るい地は wght 500、暗い地は wght 470）のアウトラインです。

粒状の公式原版は、シンボルが `assets/symbolmark.svg`（層 B）と `assets/symbolmark-b.svg`（層 A）です。どちらも公式ロゴパック v4 の PNG を、層 A・B 共通のインクの外接矩形（アルファ > 0 の和）で可逆に切り出したもので、viewBox は 824×859 です。横置きロゴの原版は `assets/logotypo-yoko.svg`（2186×457）、縦組みは `assets/logotypo.svg`（934×668）です（`-b` が層 A なのは旧名の名残）。`assets/generated/` にはこれらの原版から面積平均（事前乗算アルファ付きボックスフィルタ）で生成した PNG と ICO を収録しています。

| 出力ファイル（`assets/generated/`） | 仕様と用途 |
|---|---|
| `symbolmark.png` | 400×400、透過背景。シンボル（層 B）を縦横比を保って中央に置いたもの。`BrandMark` とスライドで使う |
| `symbolmark-a.png` / `logotypo-yoko-a.png` | 400×400 / 957×200、透過背景。層 A 用の画像。`assets/symbolmark-b.svg`・`logotypo-yoko-b.svg` から生成 |
| `logotypo-yoko.png` | 957×200、透過背景。`logotypo-yoko.svg` の左右余白を詰めた公式横置きロゴ |
| `wordmark.png` | 1167×224、透過背景。`brand/masters/wordmark-master.svg` を縦横比を保って描いたワードマーク |
| `favicon-16.png` / `favicon-32.png` / `favicon.ico` | 層 B 既定のファビコン。`brand/generated/logos/favicon-16-b.png`・`favicon-32-b.png`・`favicon-b.ico` と同じバイト列（下の「favicon」を参照） |
| `apple-touch-icon.png` | 180×180、不透明地 `#F6F6F5`、中央にシンボル 136×136 |
| `social-icon-512.png` | 512×512、不透明白地、中央にシンボル 384×384 |
| `pixel-mark-20.png` | 20×20、透過背景。円グリッド版 `V2_br_bold` から生成した極小表示用のピクセルマーク（`assets/pixel-mark-20.png` と同一バイト列） |
| `pixel-mark-18-a.svg` / `-b.svg` / `pixel-mark-16-a.svg` / `-b.svg` | 後方互換用の太線ドットアイコン（`symbolmark.svg` から 2 値化・円形ダイレーション・セル中心バイリニア縮小で生成）。`-a` は層 A（左下コバルト→右上サンフラワー）、`-b` は層 B（左上エメラルド→右下ローズ）。どちらも正立 |

### favicon（地色の角丸タイル + 層の主色の単色純ベクター）

favicon は粒状原版を縮める方式をやめ、純ベクターの `brand/masters/symbol-master.svg` から生成する構成です。地色 `#F6F6F5`（`paper-50`）の角丸タイル（角丸 22%、32px で `rx=7`、16px で `rx=3.5`）に、主墨 12%（`stroke="#141413" stroke-opacity="0.12"`、`rgba(20, 20, 19, 0.12)` 相当）の 1px 極細枠を内側へ引き、シンボルを層の主色の単色で置きます。シンボルのインクの外接矩形の中心をタイルの中心に合わせ、インクの高さは 32px で 23.0px、16px で 11.6px に揃えたうえで、小さい寸法での線の細りを防ぐため同色の線を加えて光学的に太らせています（16px 版は 0.8px、32px 版は 0.7px、角と端は丸）。明るいタブでは極細枠で縁が立ち、暗いタブでは白いタイルが浮くので、どちらでも地に沈みません。

| 層 | タイル | シンボル | ファイル（`brand/generated/logos/`） |
|---|---|---|---|
| 層 B（既定） | 地色 `#F6F6F5` + 主墨 12% の 1px 枠 | 深エメラルド `#0F7356`（`emerald-600`）・正立 | `favicon-b.svg`・`favicon-16-b.png`・`favicon-32-b.png`・`favicon-b.ico` |
| 層 A | 地色 `#F6F6F5` + 主墨 12% の 1px 枠 | 深コバルト `#1148C8`（`cobalt-600`）・正立 | `favicon-a.svg`・`favicon-16-a.png`・`favicon-32-a.png`・`favicon-a.ico` |

PNG は 16px 版と 32px 版をそれぞれ 8 倍で描いて面積平均で縮め、ICO は 16px と 32px の PNG をまとめたものです。`assets/generated/favicon*` は層 B と同じバイト列です。HTML では SVG を優先し、キャッシュに古い favicon が残らないよう `?v=5` を付けます。

```html
<link rel="icon" type="image/svg+xml" href="/favicon-b.svg?v=5">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32-b.png?v=5">
<link rel="icon" href="/favicon-b.ico?v=5" sizes="any">
```

## スライド造形規則

1920×1080 の発表スライド・動画・グラフィック制作では、`tokens/tokens.json` の配色・書体・余白と、4 層合成の静止泡網目および `assets/generated/` のロゴ資産（`logotypo-yoko.png`・`symbolmark.png`）を使用します。以下の造形規則（`.if-org-cell` のテキスト枠禁止を含む）はすべてのスライドに適用します。

### スライドの極小文字原則とカード禁止

スライドは 1 スライド 1 要点の極小文字原則を徹底します。本文段落の詰め込みや余計な注釈・注意書きは置かず、要点に絞った短い言葉だけで組み立てます。構造は余白・タイポグラフィの強弱・極細ヘアライン・直接配置（または無印の実機モック）で示し、テキストや要素を囲う引き伸ばしたうねり有機四角枠（`.if-org-cell` の横長カード利用等）や角丸シャドウカードは全面禁止です。

既存のスライドテーマに残る `.if-org-cell` 定義は過去デッキと写真マスク（`.if-org-cell.is-photo`）の後方互換のみを目的としています。新規スライドのテキスト枠には使わないでください。

### 背景の原則と全画面写真スライド（`.if-photo-bg`）

スライド背景は LP の Hero と同じ 4 層合成の静止フレーム 0（`240×135` 格子固定）を全面へ敷きます。配色テーマは層 A（`blue-gold`：ひまわりゴールド × コバルト青）と層 B（`emerald-pink`：エメラルド × ローズ `#F79AB8`）の 2 種で、`*-plain` テーマでは空気グラデを外して紙色の地だけにする仕様です。泡の線の上を通る文字でも投影時の可読性を保つため、スライド用の薄墨（`--if-ink-muted`・`--if-ink-subtle`）はどちらもアルファ `0.78` に設定しています。

全画面の写真を背景に置くスライドでは、泡網目レイヤー（`.if-foam__canvas`）と下部の白霞（`.if-bottom-scrim`）を非表示にし、写真要素（`.if-photo-bg`）をモノクロ化して白側へ持ち上げたうえで（`contrast(0.72) brightness(1.3) opacity(0.5)`）、空気グラデを `mix-blend-mode: multiply` で重ねます。見出しや要点テキストは写真の上に十分な白ベールと余白を確保して直接配置してください。

### 書き出しファイルサイズ上限（16MB 規定）と互換性

Google スライドへ持ち込めるファイルサイズ上限（16MB）を超えないよう、配布・持ち込み用のスライド書き出し（PPTX・PDF 等）は 1 デッキあたり 16MB 以下に収めます。背景や写真類は非圧縮 PNG のまま埋め込まず、WebP（Google スライド直取り込みや PPTX 経由など WebP 非対応経路では JPEG 品質 78〜85、透過ロゴのみ PNG）で圧縮し、同じ背景やロゴは同一メディア参照を使い回してください。

### ロゴ配置の原則

スライドのヘッダーには公式横置きロゴ（`logotypo-yoko.png`）を 1 枚だけ配置します（表紙は高さ 46px、その他は `.is-sm` の 32px）。トークン・泡網目スタイルを先に読み込み、そのうえでスライド用テーマを適用します。
