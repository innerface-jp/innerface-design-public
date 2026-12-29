# specs/: Lean 4 形式仕様による検品

ロゴ・トークンおよび CSS/TSX 静的制約の検品を Lean 4 の形式仕様と実行バイナリで機械判定します。トークンの数理・反スロップ走査とロゴ検品はここで仕様と判定器を持ち、目視確認の前に通します。

| ディレクトリ | 対象 | 仕様 | 判定器 | 実測ヘルパー |
|---|---|---|---|---|
| `logo-spec-lean/` | シンボルマーク・ワードマーク候補と候補のポートフォリオ（v2） | 13 公理 / 15 定理 | `check-logo` | `check_svg_with_lean.py`（SVG を描画して縦横比・面密度・頂点数を測る） |
| `tokens-spec-lean/` | トークン数理（WCAG コントラスト・Fluid 2.5 倍・光学トラッキング・角丸・モーション・OKLab 知覚色差）と CSS/TSX・対外文書の反スロップ静的走査 | 6 群 36 公理 / 18 定理 | `check-tokens` | 不要（ネイティブバイナリが `--repo <dir>` で直接読取・走査する） |

「公理」は Lean の `axiom` 宣言ではなく、カーネルで決定できる仕様述語です。定理はすべて証明済みで、`sorry`・`admit`・`native_decide` は使っていません。詳細と判断の記録は各ディレクトリの `REPORT.md` にあります。

## ビルドと実行

Lean は `elan` で入れます（バージョンは各 `lean-toolchain` で固定）。依存は `Init` だけです。

```sh
export PATH="$HOME/.elan/bin:$PATH"
(cd specs/logo-spec-lean   && lake build && lake exe check-logo   --demo)
(cd specs/tokens-spec-lean && lake build && lake exe check-tokens --demo)
```

終了コードは 0 = 合格、1 = 不合格（落ちた公理名を JSON で出す）、2 = 入力エラーです。ロゴはヘルパーで実測してから判定器へ渡し、トークンと静的反スロップ検査は `check-tokens --repo` が直接ファイルを走査します。

```sh
uv run specs/logo-spec-lean/check_svg_with_lean.py <logo.svg> --reading distinctSymbolic --tone warmTech ...
specs/tokens-spec-lean/.lake/build/bin/check-tokens --repo .
```

`check-logo` は v2 でトラック（Track M = 有機モチーフ、Track X = 非モチーフ）の申告とモチーフ数の一致（`trackValid`）を公理に加えました。`--portfolio <配列.json>` で候補の組全体を判定し、モチーフ案・非モチーフ案・セリフ／サンセリフの内訳と不合格案を JSON 1 行で出します。公式シンボル F01（円グリッド版 `V2_br_bold`、`brand/masters/symbol-master.svg`）は実測（縦横比 95%・面密度 40%・16 頂点、`svg_audit` 100/100）から `[ACCEPTED] F01: 全 13 公理+ブラインドテストを満たす` で合格します。

`check-tokens` は `tokens/tokens.json` の WCAG コントラスト 24 組と `AiTag` 半透明合成 4 組、Fluid `clamp()` の `上限 ÷ 下限 ≤ 2.5`、光学トラッキング 4 段階の単調性と和文 `-0.02em` 下限、角丸 3 値、4 段階モーションの `1ms` 縮退、および `src/`・`dist/`・`.storybook/` の禁止表現走査を単一のネイティブバイナリで判定します。`npm run test:tokens` からも呼び出されます。

第 6 群の OKLab 知覚色差は Björn Ottosson の標準 OKLab を 10^6 倍の整数で計算します（黒は `(0, 0, 0)`、白は `(1, 0, 0)` にちょうどなり、浮動小数版との差は 3×10^-6 未満）。層 B と層 A のアクセント 6 役の全 36 組で距離 0.15 以上（主色どうしは 0.20 以上）、全アクセントの彩度 0.07 以上、背景面と本文インクの明度差 `ΔL` 0.70 以上（補助インクは 0.50 以上）を判定します。

第 5 群には `brand.md`・`DESIGN.md`・`llms.txt`・`README.md`・`SKILL.md`・`brand/guide-template.html`・`specs/README.md` と `src/`・`.storybook/` の TS/TSX から空疎な英語バズワード（`revolutionary`・`game-changing`・`seamless`・`disruptive`・`synergy` など）と誇張の禁止表現（`圧倒的`・`業界初` など）を数える公理を加えました。文書で禁止語の一覧を引く行は、インラインコードの中身がその語 1 つだけで、かつ同じ行に「禁止表現」などのメタ文脈の語があるときだけ免除します。

ヘルパーが書き出す候補 JSON・実測 JSON は `runs/` に置き、Git には入れません（`.lake/` と同じく `.gitignore` 済み）。`REPORT.md` が例に出す `runs/*.json` は手元でヘルパーを走らせて作り直してください。
