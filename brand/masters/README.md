# ロゴ原版スロット

ロゴの原版は 2 系統あります。用途に応じて純ベクター原版と公式粒状原版を使い分けます。

| 系統 | 置き場 | 対応する生成物 |
|---|---|---|
| 純ベクター原版 | `brand/masters/symbol-master.svg`・`wordmark-master.svg`、白抜き用の `symbol-white-master.svg`・`wordmark-white-master.svg` | `brand/generated/logos/` のロゴ 4 体系（シンボル・ワードマーク・組み合わせ・マイクロ／アプリアイコン）× 配色 |
| 公式粒状原版 | `assets/symbolmark(-b).svg`・`assets/logotypo-yoko(-b).svg`・`assets/logotypo(-b).svg` | `brand/generated/logos/` および `assets/generated/` の公式ラスター（`symbolmark-{a,b}.png`・`favicon-*`・`apple-touch-icon-*`・`social-icon-512-*`・`logotypo-yoko-*`・`logotypo-*`） |

## 純ベクター原版（`brand/masters/`）の規格

- アウトライン化した純ベクター（`<path>` などの図形）だけで構成します（`<image>`・`<text>` を含めない）。
- `viewBox` をインクの外接矩形に合わせ、余白を入れません。シンボルを決まった画布（F01 は 256×256）のまま置くときは、ルートに `data-ink-box="x0 y0 x1 y1"` でインクの外接矩形を宣言します。配置・グラデ・favicon はこの矩形を基準に計算します。ワードマークは上端を `f` の上端、下端をベースライン付近に合わせます。
- **白抜きの穴は `fill="none"` か `fill-rule="evenodd"`（または `clip-rule`）の穴で表します**。白で塗った図形を重ねて中抜きを表現しません。
- グラデーションはインクの外接矩形に `userSpaceOnUse` で掛け、層 B は `t = 0.45·nx + 0.55·ny`、層 A は `t = 0.55·nx + 0.45·(1 − ny)` とします。
- **シンボルは正立で描きます**。層 A・層 B・単色墨・白抜き・スタンプとも同じ向きとし、上下反転も 180° 回転も行いません。
- 白抜き用の原版（`*-white-master.svg`）は暗い地で太って見えないよう細らせた形にします。

## 公式粒状原版（`assets/`）の規格

- `viewBox` が描画の窓になります。シンボルはインクに密着させています。
- 横組みのラスター出力は左右をインクの外接矩形から 4 単位ずつ空けて詰め、高さ 200px に揃えています。縦組みは `viewBox` の窓をそのまま 400×400 としています。

## 収録原版の出どころ

公式ロゴパック v4（F01 円グリッド版 `V2_br_bold`、2026-12-10 確定）から作成しています。

- `symbol-master.svg`: パックの `symbol-mono.svg` のパス（10 個のアポロニウスの接円の弧で構成し右下内側アーチを最大 6.5px 補強した `V2_br_bold`、閉じた 3 次ベジェ 1 本・16 頂点）をそのまま使い、`fill="currentColor"` にしています。256×256 の画布のままで、インクの外接矩形はベジェの極値で測った `25 20.78 231 235.5` を `data-ink-box` に記載しています。
- `symbol-white-master.svg`: パックの `symbol-white.svg` のパス（墨より約 0.55、面積比 3.0% 細い）。画布とインクの外接矩形の宣言値は墨と同じです。
- `wordmark-master.svg` / `wordmark-white-master.svg`: パックの `wordmark-mono.svg`・`wordmark-white.svg` の 9 パスです。Newsreader（SIL Open Font License 1.1、`assets/fonts/`）の opsz 36 で、墨は wght 500、白抜きは wght 470 のアウトラインになっています。viewBox はインクに密着させた `0 0 602.29 115.64`（墨のインクの外接矩形、白抜きも同じ枠）です。
- `assets/symbolmark(-b).svg`・`logotypo-yoko(-b).svg`・`logotypo(-b).svg`: パックの粒状 PNG（`symbol-layer-{b,a}-1024.png`・`lockup-horizontal-layer-{b,a}-2400.png`・`lockup-stacked-layer-{b,a}-1200.png`）を、層 A・B 共通のインクの外接矩形（アルファ > 0 の和）で可逆に切り出し、`<image>` 1 枚の SVG に包んだものです。
- 横組み・縦組みの比率はパックの `lockup-*.svg` に配置されたパスのベジェの外接矩形から測っています。純ベクター原版から作った横組み・縦組みはパックの配置と画素で一致します（IoU: 横組み 0.9997、縦組み 0.998 以上）。
