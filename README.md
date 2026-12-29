# innerface-design-public

`innerface-jp/innerface-design-public` は `innerface` のデザイントークン、ブランド資産、React UI コンポーネント、Storybook、および Lean 4 形式検品仕様を管理するリポジトリです。ブランド規則は [brand.md](brand.md)、実装仕様は [DESIGN.md](DESIGN.md) にまとめています。

このリポジトリは `@innerface/design-system` パッケージとして各プロダクトから参照されます。公開 LP（`innerface.jp`・`protocol.innerface.jp`）は git 依存としてコンポーネントとトークンを取り込み、層 A（`api.innerface.jp`）および層 B（`app.innerface.jp`）のサービスは生成済みの `dist/tokens.css` とアイコン資産を同期して見た目を揃えます。ロゴは静止形（円グリッド版 `V2_br_bold`）を基準とし、映像や UI での出現時も輪郭の変形・扇形切り欠き・上下反転・180° 回転は行わず、必要な場合のみ静かな不透明度フェード（`opacity`）で提示します。

## ディレクトリ構成

| パス | 役割 |
|---|---|
| `tokens/tokens.json` | W3C DTCG 形式の 3 層トークン定義（色・書体・Fluid 余白・文字サイズ・光学トラッキング 4 段階 `--if-tracking-display` / `heading` / `body` / `caption`・角丸・モーション等）。`dist/` 配下の生成元 |
| `assets/` | 公式シンボル F01（円グリッド版 `V2_br_bold`）の粒状 SVG（`symbolmark.svg`・`logotypo-yoko.svg`・`logotypo.svg`）、極小用 `pixel-mark-20.png`、ワードマーク・見出し書体（`assets/fonts/`）、生成済みの PNG・アイコン（`assets/generated/`） |
| `brand/` | ロゴの純ベクター原版（`brand/masters/`）、生成したロゴ 4 体系と 18 点ピクセルアイコン（`brand/generated/`・`brand/icons/`）、オフライン単一 HTML のブランドガイド（`brand/index.html`） |
| `src/` | React コンポーネント、`src/foam/`（LP・スライド・映像で共通に使う泡網目描画）、`src/styles/`、Storybook の Story |
| `scripts/` | トークン生成（`build-tokens.mjs`）、アイコン生成（`build-pixel-icons.mjs`）、ブランドガイド・ロゴ生成（`build-brand-system.mjs`）のスクリプト |
| `specs/` | Lean 4 形式仕様と実行バイナリによる検品（`logo-spec-lean/`・`tokens-spec-lean/` の 2 本）。`tokens-spec-lean/` は 6 群 36 公理・18 定理（`clamp()` の 200% 拡大定理を含む）とネイティブ実行バイナリ `check-tokens` で、トークン数理・コントラスト・光学トラッキング・静的反スロップ・OKLab 知覚色差・対外文書の空疎なバズワード走査を検査する。使い方は [specs/README.md](specs/README.md) |
| `tests/` | `check-tokens` 呼び出しと配布物・アイコンの再現性検査（`tokens.test.mjs`）、ブランド生成物検査（`brand.test.mjs`）、Playwright 検査（`components.spec.ts`） |

## 開発と検証コマンド

動作環境は Node.js 24.2 以上（npm 11）で、テストやビルドは直列実行を前提としています。`npm run test:tokens` で走る `tests/tokens.test.mjs` は `specs/tokens-spec-lean/` の Lean 4 ネイティブ実行バイナリ `check-tokens` を呼び出し、バイナリが未ビルドの場合は `elan` の `lake build` を先に実行します。

```sh
npm install                  # prepare で dist/ 配下のトークン配布物 6 ファイルを自動生成する
npm run build                # トークン生成 → アイコン生成 → 型検査
npm run build:brand          # ロゴ 4 体系・アイコン 18 点・ブランドガイド（brand/index.html）を再生成する
npm run build-storybook      # storybook-static/ を出力する
npm run test:tokens          # check-tokens の実行と配布物・アイコンの再現性を検査する
TMPDIR=/dev/shm npm test     # test:tokens → test:brand → Storybook 再生成＋test:components を直列実行
npm run storybook            # Storybook 開発サーバー（6006 番ポート）を起動する
```

## パッケージの参照構成

他リポジトリからはコミット SHA を固定した git 依存として参照します。

```sh
npm install "git+https://github.com/innerface-jp/innerface-design-public.git#<commit-sha>"
```

インストール時に `prepare` スクリプトが走り、`dist/tokens.css`・`dist/tailwind-theme.css`・`dist/motion-tokens.ts`・`dist/motion-tokens.js`・`dist/motion-tokens.d.ts`・`dist/video-tokens.json` の 6 ファイルが生成されます。光学トラッキング 4 段階トークン（`--if-tracking-display`・`--if-tracking-heading`・`--if-tracking-body`・`--if-tracking-caption`）は `dist/tokens.css` に `:lang(en)` / `:lang(ja)` の和欧自動切替付きで出力され、`dist/tailwind-theme.css` の `--tracking-*` と `dist/video-tokens.json` の `primitives.tracking` にも同期されます。

React コンポーネント（`.` と `./brand-mark-original`）は TypeScript ソースのまま配置しています。利用側には `?url` を解決できるバンドラ（Vite 等）と、`tsconfig.json` の `moduleResolution: "Bundler"`・`allowImportingTsExtensions: true`・`types: ["vite/client"]` が必要です。`./motion-tokens`（JS と型定義）・`./video-tokens`・`./foam-core`・`./tokens.css`・`./tailwind-theme.css`・`./foam.css` は Node.js やバンドラ以外の環境からもそのまま読み込めます。

## ライセンス

本リポジトリに含まれるコード、デザイントークン、ドキュメント、形式仕様、公式ロゴ、およびブランド資産はすべて **All Rights Reserved** です。閲覧および参照を目的として公開しており、事前の書面による許諾のない複製・改変・再配布・商用利用・商標利用はできません。詳細は [LICENSE](LICENSE) を確認してください。

同梱されている第三者オープンソース書体（`assets/fonts/` の Newsreader および Space Grotesk）には、各書体の原ライセンスである **SIL Open Font License 1.1** が適用されます。著作権表示とライセンス全文は [assets/fonts/licenses.md](assets/fonts/licenses.md) を参照してください。
