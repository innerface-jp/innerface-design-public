# ロゴ原版スロット（v3.0 `founder_locked`）

公式ロゴは単色顔料インクの純ベクター原版 1 系統を基準とし、`npm run build:brand` と `npm run build:icons` で全配色・全寸法の生成物とブランドガイド（`brand/index.html`）を決定的に作り直します。

| 種別 | 置き場 | 内容 |
|---|---|---|
| 純ベクター原版（ロゴ） | `brand/masters/symbol-master.svg`（層 B・内向き括弧）・`symbol-a-master.svg`（層 A・外向き括弧）・`wordmark-master.svg`・`lockup-app-master.svg`・`lockup-drive-master.svg` | `brand/generated/logos/` のロゴ 4 体系と副題付きロックアップ 8 種（各層 4 配色） |
| 純ベクター原版（独自アイコン 17 点） | `brand/masters/icons/*.svg`（24×24 純ベクターソリッド塗り、`shape-rendering="geometricPrecision"`、`fill="currentColor"`、`between-space` 廃止、`disclosure-ai` は左半塗り円 ◐） | `brand/icons/*.svg`・`brand/icons/sprite.svg`・`brand/icons/manifest.json` および `brand/index.html` の埋め込みスプライト |
| 公式単色 SVG | `assets/symbolmark.svg`（層 B `#055134`）・`symbolmark-a.svg`（層 A `#133F95`）・`logotypo-yoko(-a).svg`・`logotypo(-a).svg` | `assets/generated/` の PNG・ICO・ドットマークおよび React `BrandMark` 向けアセット |

## 幾何規則（v3.0 確定）

- **公式シンボル F01 `founder_locked`**：
  - 層 B（`innerface / app`・主役）：2 つの括弧が内側へ向き合う形（`symbol-master.svg`、`viewBox="0 56 703 703"`、`data-ink-box="0 56 703 759"`）。
  - 層 A（`innerface / drive`）：2 つの括弧が外側を囲む形（`symbol-a-master.svg`、`viewBox="0 56 703 703"`、`data-ink-box="0 56 703 759"`）。
  - どちらも **水平 0.00° 固定** で運用します。回転、傾斜、引き伸ばし、旧 2 色グラデーション（`V2_br_bold`）は使用しません。
- **公式ワードマーク**：全面小文字 `innerface` のアウトライン原版（`wordmark-master.svg`、`viewBox="860 0 3716 759"`、`data-ink-box="860 0 4576 759"`）。副題（`innerface / app`・`innerface / drive`）には `Spectral`（SIL OFL 1.1）400 を使います。
- **横組み比率**：シンボル（703×703、`y = 56..759`）の右へ `157` 単位（シンボル幅の `0.2233` 倍）の間隔を空け、ワードマーク（`x = 860..4576`、`y = 0..759`）をベースライン揃えで組みます。
- **縦組み比率**：シンボルの下にシンボル高の `0.20` 倍の間隔を空け、ワードマークを中央揃えで置きます。
- **クリアスペース**：4 辺ともシンボル高の `0.5` 倍以上を確保します。

## 差し替えの手順

1. アウトライン化した純ベクター（`<path>` 等の図形のみ。`<image>`・`<text>`・`<foreignObject>` 不可）を `brand/masters/` と `assets/` に配置します。
2. `npm run build` および `npm run build:brand` を実行します。
3. `npm run test:tokens`（Lean 4 `check-tokens` 含む）と `npm run test:brand` で再現性と規約整合を確認します。
