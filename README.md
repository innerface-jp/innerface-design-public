# innerface-design-public

公開デザインガイド: https://innerface-jp.github.io/innerface-design-public/

`innerface-jp/innerface-design-public` は `innerface` のデザインシステム v2.0（ブランド規則、デザイン仕様、デザイントークン、ロゴ原版、生成ロゴ、ピクセルアイコン、書体、ブランドガイド）を閲覧および参照用に公開している資料リポジトリです。ブランド規則は [brand.md](brand.md)、詳細仕様は [DESIGN.md](DESIGN.md)、要点一覧は [llms.txt](llms.txt) にまとめています。

`innerface` は分散パーソナル DB・プロトコル領域の層 A（`api.innerface.jp`・`protocol.innerface.jp`：コバルト青 × ひまわりゴールド）と、対話アプリ・公開 LP・印刷物の層 B（`app.innerface.jp`・`innerface.jp`：エメラルド × ローズ）の 2 層配色で見た目と意味を揃えます。ロゴは静止形（円グリッド版 `V2_br_bold`）を基準とし、映像や UI での出現時も輪郭の変形・扇形切り欠き・上下反転・180° 回転は行わず、必要な場合のみ静かな不透明度フェード（`opacity`）で提示します。

## デザインガイドの閲覧

- オンライン閲覧: [innerface ブランドガイド（GitHub Pages）](https://innerface-jp.github.io/innerface-design-public/)
- オフライン閲覧: リポジトリを取得し、`brand/index.html` をブラウザで直接開くと、ロゴ・色・書体・アイコン・実寸 Configurator・`brand.md` 全文を外部通信なしで確認できます。

## ディレクトリ構成

| パス | 役割 |
|---|---|
| `brand/index.html` | 外部依存なしで単体動作するブランドガイド。ロゴ 4 体系・色トークン・書体標本・実寸 Configurator・すりガラスと Do / Don't・泡網目・アイコン 18 点・`brand.md` 全文を収録 |
| `brand/masters/` | 公式シンボル F01（円グリッド版 `V2_br_bold`）およびワードマークの純ベクター原版（`symbol-master.svg`・`wordmark-master.svg`・白抜き用原版）。仕様は [brand/masters/README.md](brand/masters/README.md) |
| `brand/generated/` | 純ベクター原版および公式粒状原版から出力したロゴ 4 体系（シンボル・ワードマーク・横組み・縦組み・マイクロ／アプリアイコン・favicon）とメタデータ（`manifest.json`） |
| `brand/icons/` | 16×16 整数グリッドの独自ピクセルアイコン 18 点（個別 SVG、`sprite.svg`、`manifest.json`） |
| `tokens/tokens.json` | W3C DTCG 形式の 3 層トークン定義（色・書体・8px 固定余白・Fluid 余白・Fluid 文字サイズ・光学トラッキング 4 段階・角丸 3 値・4 段階モーション等） |
| `assets/` | 公式シンボル F01 の粒状原版 SVG（`symbolmark.svg`・`logotypo-yoko.svg`・`logotypo.svg` 等）、極小用 `pixel-mark-20.png`、生成済みの PNG・アイコン（`assets/generated/`）、ワードマーク・見出し書体（`assets/fonts/`） |
| `brand.md` | デザイナー・実装者・AI 向けのブランドシステム仕様書 |
| `DESIGN.md` | トークン、配色、モーション、UI 部品、泡網目、3D CG、スライド造形の詳細仕様書 |
| `llms.txt` | AI・機械可読向けのデザインシステム要点索引 |

## ライセンス

本リポジトリに含まれるデザイン資料、デザイントークン、ドキュメント、公式ロゴ、およびブランド資産はすべて **All Rights Reserved** です。閲覧および参照を目的として公開しており、著作権者の事前の書面による許諾なく、複製・改変・再配布・商用利用・商標利用はできません。詳細は [LICENSE](LICENSE) を確認してください。

同梱されている第三者オープンソース書体（`assets/fonts/` の Newsreader および Space Grotesk、ならびに `brand/index.html` に埋め込まれたサブセット）には、各書体の原ライセンスである **SIL Open Font License 1.1** が適用されます。著作権表示とライセンス全文は [assets/fonts/licenses.md](assets/fonts/licenses.md)、収録ファイル一覧は [assets/fonts/LICENSE.md](assets/fonts/LICENSE.md) を参照してください。
