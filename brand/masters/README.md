# ロゴ原版スロット

ロゴの原版は 2 系統あります。どちらも差し替えて `npm run build:brand` を実行すれば、生成物とブランドガイド（`brand/index.html`）が作り直されます。

| 系統 | 置き場 | 作られるもの |
|---|---|---|
| 純ベクター原版 | `brand/masters/symbol-master.svg`・`wordmark-master.svg`、白抜き用の `symbol-white-master.svg`・`wordmark-white-master.svg`（任意で `symbol-micro-master.svg`） | `brand/generated/logos/` のロゴ 4 体系（シンボル・ワードマーク・組み合わせ・マイクロ／アプリアイコン）× 配色 |
| 公式粒状原版 | `assets/symbolmark(-b).svg`・`assets/logotypo-yoko(-b).svg`・`assets/logotypo(-b).svg` | `brand/generated/logos/` の公式ラスター（`symbolmark-{a,b}.png`・`favicon-*`・`apple-touch-icon-*`・`social-icon-512-*`・`logotypo-yoko-*`・`logotypo-*`） |

2 系統は自動では同期しません。シンボルの形を変えたときは、両方を差し替えます。

## 差し替えの手順

1. 手で仕上げた原版を同じファイル名で上書きします。
   - シンボルの形を変えるときは、`brand/masters/symbol-master.svg`・`symbol-white-master.svg` と `assets/symbolmark.svg`（層 B）・`assets/symbolmark-b.svg`（層 A）を差し替えます。
   - 16px・24px のマイクロを手で調整したいときは、`brand/masters/symbol-micro-master.svg` を置きます（現在は置いておらず、`symbol-master.svg` に線を足して描きます）。
   - ワードマークを変えるときは、`brand/masters/wordmark-master.svg`・`wordmark-white-master.svg`、および公式横組み・縦組みの `assets/logotypo-yoko(-b).svg`・`assets/logotypo(-b).svg` を更新します。
2. `npm run build:brand` を実行します。手元のプレビュー一式も更新するときは `BRAND_PREVIEW_OUT=<置き場> npm run build:brand` を指定します（指定しなければリポの外へは書き出しません）。
3. 警告（「インクの外接矩形と viewBox の間に余白があります」）が出たら、`viewBox` または `data-ink-box` を直してもう一度ビルドします。
4. `npm run test:brand` で再現性を確かめ、`brand/index.html` をブラウザで開いて目視確認します。

## 純ベクター原版（`brand/masters/`）が守ること

- アウトライン化した純ベクター（`<path>` などの図形）だけで描きます。`<image>`・`<text>` が入っていると、ビルドはエラーで止まります。
- `viewBox` をインクの外接矩形に合わせ、余白を入れません。余白が `viewBox` の 1% を超えると、組み合わせの間隔とクリアスペースがずれるためビルドが警告を出します。シンボルを決まった画布（F01 は 256×256）のまま置くときは、ルートに `data-ink-box="x0 y0 x1 y1"` でインクの外接矩形を宣言します。ビルドは配置・グラデ・favicon をこの矩形で計算し、描いたインクと 1% 以内で合うかを確かめます。ワードマークは上端を `f` の上端、下端をベースライン付近に合わせます。
- **白抜きの穴は `fill="none"` か `fill-rule="evenodd"`（または `clip-rule`）の穴で表します**。色はすべて配色ごとの単一の塗りに置き換わるため、白で塗った図形を重ねた「白抜き」は配色の色で塗りつぶされて消えます。
- 色は何で指定してもかまいません。`fill` と `stroke` の属性、`style`、`<style>` のクラス、未指定（既定の黒）のどれも配色ごとの塗りへ置き換わります。`fill="none"` はそのまま残ります。
- 原版の中のグラデ定義は使いません（配色のグラデで塗り直します）。グラデはインクの外接矩形に `userSpaceOnUse` で掛かり、層 B は `t = 0.45·nx + 0.55·ny`、層 A は `t = 0.55·nx + 0.45·(1 − ny)` になります。図形を `transform` 付きの `<g>` に入れないでおくと向きがずれません。
- **シンボルは正立で描きます**。層 A・層 B・単色墨・白抜き・スタンプとも同じ向きで、ビルドは上下反転も回転もしません。
- 白抜き用の原版（`*-white-master.svg`）は暗い地で太って見えないよう細らせた形にします。置いていなければ、墨の原版を白で塗ります。
- `symbol-micro-master.svg` は線（`stroke`）で描いてかまいません。線の太さは原版の値をそのまま使い、ビルド時には線を太らせません。

## 公式粒状原版（`assets/`）が守ること

- Illustrator 書き出しの PNG 埋め込み（`<image … data:image/png;base64,…>`）でも、`<image>` のない純ベクターでも扱えます。
  - PNG 埋め込みは各 `<image>` を `transform` の位置へ重ね、`viewBox` の窓を切り出します。
  - 純ベクターは sharp（librsvg）でそのまま描きます。
- `viewBox` が描画の窓になります。シンボルはインクに密着させます（余白は警告）。横組みは左右をインクの外接矩形から 4 単位ずつ空けて自動で詰め、高さ 200px にします。縦組みは `viewBox` の窓をそのまま 400×400 にします。

## いまの原版の出どころ

公式ロゴパック v4（F01 円グリッド版 `V2_br_bold`、2026-12-10 確定）から作成しています。

- `symbol-master.svg`: パックの `symbol-mono.svg` のパス（10 個のアポロニウスの接円の弧で構成し右下内側アーチを最大 6.5px 補強した `V2_br_bold`、閉じた 3 次ベジェ 1 本・16 頂点）をそのまま使い、`fill="currentColor"` にしています。256×256 の画布のままで、インクの外接矩形はベジェの極値で測った `25 20.78 231 235.5` を `data-ink-box` に記載しています。
- `symbol-white-master.svg`: パックの `symbol-white.svg` のパス（墨より約 0.55、面積比 3.0% 細い）。画布とインクの外接矩形の宣言値は墨と同じです。
- `wordmark-master.svg` / `wordmark-white-master.svg`: パックの `wordmark-mono.svg`・`wordmark-white.svg` の 9 パスです。Newsreader（SIL Open Font License 1.1、`assets/fonts/`）の opsz 36 で、墨は wght 500、白抜きは wght 470 のアウトラインになっています。viewBox はインクに密着させた `0 0 602.29 115.64`（墨のインクの外接矩形、白抜きも同じ枠）です。
- `symbol-micro-master.svg`: 置いていません。F01（`V2_br_bold`）は `symbol-master.svg` に線を足すだけで 16・24・32px でも形が残ります。
- `assets/symbolmark(-b).svg`・`logotypo-yoko(-b).svg`・`logotypo(-b).svg`: パックの粒状 PNG（`symbol-layer-{b,a}-1024.png`・`lockup-horizontal-layer-{b,a}-2400.png`・`lockup-stacked-layer-{b,a}-1200.png`）を、層 A・B 共通のインクの外接矩形（アルファ > 0 の和）で可逆に切り出し、`<image>` 1 枚の SVG に包んだものです。
- 横組み・縦組みの比率はパックの `lockup-*.svg` に配置されたパスのベジェの外接矩形から測っています。純ベクター原版から作った横組み・縦組みはパックの配置と画素で一致します（IoU: 横組み 0.9997、縦組み 0.998 以上）。
