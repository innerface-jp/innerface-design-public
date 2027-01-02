# innerface デザインシステム（公開資料ミラー v3.0.0）

このリポジトリは `innerface` デザインシステム v3.0.0 の公開資料ミラーです。ブランドガイド、W3C DTCG 3 層トークン、公式 F01 `founder_locked` ロゴ、副題付きロックアップ、独自ソリッドアイコン 17 点、高解像度刷版、質感テクスチャ、および同梱書体ライセンスを収録しています。

- 公開デザインガイド：https://innerface-jp.github.io/innerface-design-public/
- オフライン閲覧：`brand/index.html` をブラウザで直接開くと、外部通信なしで全節を閲覧できます。

## ディレクトリ構成

| パス | 内容 |
|---|---|
| `brand/index.html` | オフライン単一 HTML のブランドガイド（7 節・実寸 UI Configurator・16:9 スライド規格） |
| `brand/masters/` | F01 `founder_locked` 純ベクター原版、副題ロックアップ原版、独自アイコン 17 点原版 |
| `brand/generated/` | ロゴ 4 体系、副題ロックアップ 8 種、favicon、マニフェスト |
| `brand/icons/` | 24×24 純ベクターソリッドアイコン 17 点とスプライト |
| `tokens/tokens.json` | W3C DTCG 形式の v3.0 3 層トークン定義（色・書体・トレペ・Fluid・光学トラッキング・スライド規格） |
| `assets/` | 公式 SVG、同梱 4 書体と `OFL.txt` 原典、インク粒状・トレペ PNG タイル、v18 標本・高解像度刷版 3 種 |
| `brand.md` | ブランド規則正本（2 層構成・声のトーン・質感配分・禁止事項） |
| `DESIGN.md` | 実装仕様書（トークン・部品・Lean 4 形式検品の概要） |
| `llms.txt` | AI エージェント向けの構造化要約 |

## 2 層対外構成

- 層 B（主役・既定）：`innerface / app`（`innerface.jp` / `app.innerface.jp`）。無地緑紙 `#F2F7F5` と単色エメラルド顔料 `#055134` を使います。
- 層 A：`innerface / drive`（`drive.innerface.jp` / `api.innerface.jp`）。無地青紙 `#F3F6FA` と単色コバルト顔料 `#133F95` を使います。
- 停止・失効（共通）：鉱物洋紅 `#A61E3A` を使います。

## ライセンス

`innerface` のブランド資産（ロゴ・副題ロックアップ・アイコン・刷版・質感タイル・トークン・文書・HTML ガイド）は All Rights Reserved です。無断での再配布、改変、別製品への流用はできません。

同梱の 4 書体（`Zen Kaku Gothic Antique`・`Shippori Mincho`・`Spectral`・`Xanh Mono`）は SIL Open Font License 1.1 に従います。原典は [`LICENSE`](LICENSE) および [`assets/fonts/licenses.md`](assets/fonts/licenses.md) を参照してください。
