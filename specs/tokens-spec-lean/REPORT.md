# innerface デザイントークン検品仕様の Lean 4 形式化 報告

## 結論

### 2026-12-11 の拡張(第 6 群 OKLab 知覚色差と、空疎なバズワード・誇張コピーの走査)

- 5 群 30 公理・12 定理を、**6 群 36 公理・18 定理**に広げた(補題 `natAbs_sub_comm'` を別に 1 つ置いた)。既存の公理名 30 個と定理 12 個は、名前も主張もそのまま残している。証明の変更は、定理 10 の `intro` の型に末尾の `_` を 1 つ足したことと、定理 12 の `simp` に `oklabValid` を足したことの 2 点だけ。
- 第 6 群 `oklabValid`(5 公理)では、Björn Ottosson(2020)の標準 OKLab を 10^6 倍の整数で計算する。`Spec.lean` に `Float` はない。黒は厳密に `⟨0, 0, 0⟩`、白は厳密に `⟨1000000, 0, 0⟩` になる(定理 13 を `decide +kernel` で証明)。浮動小数版との差は、4096 色の格子で最大 2.53×10^-6、無作為な 20,000 色(Python で確認)で最大 2.78×10^-6 だった。
- 第 5 群に `slop.noBuzzwordsOrForbiddenCopy` を足した。対外・正本文書 7 本(必須 5 本・任意 2 本)と、`src/`・`.storybook/` の TS/TSX にある空疎な英語バズワード 26 語と日本語の誇張表現 8 語を数える。禁止語の一覧を引く行だけは、「文書」「インラインコードの中身がその語 1 つだけ」「同じ行にメタ文脈の語」の 3 つが揃ったときに免除する。
- 実物のリポジトリは **PASS** だった。`--out` で書き出した成果物は、`name` を除いて `canonicalWitness` と完全に一致した(一時ファイルの Lean で `DecidableEq` を使って比べた)。
- `check-tokens --repo .` は 90〜92 ms(再レビュー修正後の 5 回。初版は 93〜96 ms)。同じ機械・同じ作業ツリーで、変更前のバイナリは 80〜83 ms だった。`--demo` は 95〜98 ms(5 回)。
- `npm run test:tokens` は 7/7、`npm run test:brand` は 15/15 で合格。

### 2026-12 初版

- `tests/tokens.test.mjs` が JS の浮動小数と正規表現で行っていたトークンの数理と反スロップ静的走査を、Lean 4.36.0 で 5 群 30 公理として形式化した。依存は `Init` だけで、Mathlib は使っていない。`Spec.lean` に `Float` はない。
- 求められた 12 定理はすべて証明済み。`sorry`・`native_decide`・`admit` は 0 件。`lake build` は終了コード 0、警告 0。
- `check-tokens --repo .` はリポジトリを Lean の `IO` だけで読む(Python・Node は呼ばない)。実物のリポジトリは **PASS**(終了コード 0)で、実行時間は 5 回とも 85〜86 ms(うちプロセス起動が約 30 ms)。
- 走査で組み立てた成果物は、名前を除いて `canonicalWitness` と完全に一致した。
- `--demo` は証人 1 つと不良例 10 個のすべてで、合否と `failedAxioms` が期待どおり。走査規則の自己検査(22 例と補助 11 項目)も通る。
- `tests/tokens.test.mjs` は 364 行・22 テストから 104 行・7 テストに減った。重複していた検査は `check-tokens` の呼び出しに置き換えた。

## 構成

| ファイル | 中身 |
|---|---|
| `InnerfaceTokensSpec/Spec.lean` | 型(`TokensArtifact` と 6 つの部分記録)、sRGB 線形化表 `srgbLinE9`、`luminanceE13`・`alphaComposite`・`meetsContrast`、整数 OKLab(`icbrtRound`・`divRoundSigned`・`toOklabE6`・`oklabDistSqE12`・`meetsOklabDist`・`oklabDeltaLE6`・`meetsOklabDeltaL`・`oklabChromaSqE12`)、36 公理、6 群と `TokensSystemValid`、`Decidable` instance、`evalTokensValid` / `tokensChecks` / `failedTokensAxioms`、証人 1 つと不良例 13 個 |
| `InnerfaceTokensSpec/Theorems.lean` | 定理 1〜18 と補題 `natAbs_sub_comm'` |
| `Main.lean` | `check-tokens` 実行ファイル(リポジトリの走査、`Lean.Data.Json` を使うのはここだけ)。バズワード走査と、自己検査用の浮動小数 OKLab(精度の比較にだけ使う)もここに置く |

## 整数化したコントラスト計算

- `srgbLinE9[c]`(`c = 0..255`)は、WCAG の線形化式の値を 10^9 倍して四捨五入した表である。`c ≤ 10` は `(c/255)/12.92`、`c ≥ 11` は `((c/255 + 0.055)/1.055)^2.4`。60 桁の 10 進演算で作り、`[0] = 0`・`[255] = 10^9`・狭義単調増加を確かめた。0.5 に近い丸めの境目は 1 つもない。
- 相対輝度は `2126·R + 7152·G + 722·B`(10^13 倍)である。0.05 は `5·10^11` として、比の判定を掛け算にした。AA(4.5)は `2(hi + off) ≥ 9(lo + off)`、AAA(7)は `hi + off ≥ 7(lo + off)` である。
- AI-Tag の合成は `(α·fg + (10^4 − α)·bg + 5000) / 10^4`(α は 10^4 倍)。JS の `Math.round(a*v + (1-a)*under)` と同じ 4 色(`225,230,241`・`234,239,250`・`225,234,231`・`233,242,240`)になる。
- 一致の確認: 無作為な 4,000 組の色を、JS と同じ浮動小数の式と `meetsContrast` の両方で判定した。AA・AAA ともに食い違いは 0 件だった(しきい値から 10^-6 以内の組は除いた)。

## 整数の OKLab(第 6 群)

- 線形 sRGB は既存の `srgbLinE9`(10^9 倍)を使う。Ottosson の M1 の係数を 10^10 倍した整数を掛け、`(… + 5) / 10` で四捨五入して LMS を 10^18 倍の整数にする。各行の係数の和は 10^10・9999999999・10^10 で、M2 の各行の和は 9999999935・0・373 である。そのため、白が厳密に `⟨1000000, 0, 0⟩` になるのは三乗根と `divRoundSigned` の丸めの結果であり、係数の和からは出てこない(定理 13 でカーネルが確かめている)。
- `icbrtRound` は最近傍の整数三乗根である。`cbrtFloorAux` が上の桁から 20 段の構造的再帰で床 `r` を決め(`partial` は使わない)、`(2r + 1)^3 ≤ 8x` なら `r + 1` を返す。`x < 2^60` なら正しく、10^18 < 2^60 である。
- 非線形 LMS(10^6 倍)に M2 の係数(10^10 倍)を掛け、`divRoundSigned`(0.5 は 0 から遠い側へ丸める符号付きの除算)で 10^10 で割る。結果は 10^6 倍の `OklabE6`(`L`・`a`・`b : Int`)になる。
- 距離・明度差・彩度は平方根を取らず、2 乗(10^12 倍)としきい値の 2 乗で比べる。
- 精度:
  - `--demo` の自己検査では、各チャンネル 16 段(0・17・…・255)の 4096 色を `Float` の参照式(sRGB の式・`Float.cbrt`)と比べ、最大誤差は 2.532×10^-6(< 3×10^-6)だった。
  - Python(倍精度)でも無作為な 20,000 色を比べ、最大誤差は 2.78×10^-6 だった。
  - 層 A の主色 `⟨17, 72, 200⟩` は `⟨459581, -24531, -204568⟩`、層 B の主色 `⟨15, 115, 86⟩` は `⟨494978, -94722, 21834⟩` になる。どちらも自己検査で固定している。
- 実測値(しきい値): 主色どうしの距離 0.2397(≥ 0.20)。層をまたぐアクセント 36 組の最小は 0.1823(層 B `air-soft` と層 A `foam-light`、≥ 0.15)。アクセント彩度の最小は 0.0937(層 B `accent-text`、≥ 0.07)。明度差 `ΔL` は `bg-base`/`bg-surface` と `contrast-high` で 0.782 / 0.809(≥ 0.70)、`contrast-medium` で 0.563 / 0.591(≥ 0.50)。
- `Decidable` instance で気づいたこと: `meetsOklabDeltaL … 700000 = true` を `∧` でつないだ公理に、既存と同じ `inferInstanceAs (Decidable (_ ∧ _))` を使うと、カーネルが `deterministic timeout` になった。しきい値のリテラルを 1 ずつ剥がして比べにいくためとみている。OKLab 群の 5 つは `by unfold …; infer_instance` で作ると 1 秒ほどで通る。

## 空疎なバズワード・誇張コピーの走査(第 5 群に追加)

- 走査対象:
  - 必須の 5 本: `brand.md`・`DESIGN.md`・`llms.txt`・`skills/innerface-design-knowledge/SKILL.md`・`brand/guide-template.html`。どれも `readOpt` で読む。
    - 欠けても例外(終了コード 2)にはしない。`走査する文書 — brand/guide-template.html: ファイルがない` のように指摘し、`slop.noBuzzwordsOrForbiddenCopy` で REJECT(終了コード 1)にする。落とす理由は 2 つ重ねてある。1 つは、`scannedCopyDocs` を必須の 5 本だけで数えるので `≥ 5` が偽になること。もう 1 つは、欠けた必須文書を `buzzwordOrForbiddenCopyHits` にも 1 件ずつ数えること。
    - 初版の修正では任意の README 2 本も `scannedCopyDocs` に数えていた。そのため、README があると必須の 1 本が欠けても 6 ≥ 5 で合格してしまっていた(再レビューの P1)。
    - `llms.txt`・`SKILL.md` が欠けたときの終了コードは、変更前と同じ 1 のまま。
    - ロゴの禁止文字列の走査も、`brand/guide-template.html` を `readOpt` で読み、欠けていれば飛ばす(欠落はコピー走査が指摘する)。
    - `npm run test:tokens` の 2 番目のテストでは、一時コピーに `README.md`・`specs/README.md` も写す(`specs/` は `README.md` だけをファイル単体で写す)。そのうえで `brand/guide-template.html` を消し、終了コード 1 で `slop.noBuzzwordsOrForbiddenCopy` が落ちることを確かめている。
  - あれば読む 2 本: `README.md`・`specs/README.md`。テストの一時コピーには無い。
  - `src/`・`.storybook/` の `.ts`・`.tsx`。既存の `srcFiles` ループで読んだ内容をそのまま使う。
  - `brand/index.html` は対象外。2.2 MB の base64 フォントを含む生成物で、元の `brand.md` と `brand/guide-template.html` を直接走査しているうえ、`test:brand` がバイト一致を保証している。
- `scannedCopyDocs` は、走査した必須の文書の数(実物は 5)。任意の README 2 本は走査するが、この数には入れない。公理は `buzzwordOrForbiddenCopyHits = 0 ∧ scannedCopyDocs ≥ 5`。`--json` で文書を 1 本も走査していない成果物を渡しても、空虚に合格しない。
- 語の照合:
  - 英語 26 語(ハイフンなし・空白区切りの別表記 `game-changer`・`game changer`・`cutting edge`・`world class`・`next gen`・`next generation` を含む)は ASCII の大文字小文字を区別せず、前後が ASCII 英数字でない位置だけ数える(`seamlessness`・`supercharged`・`nonseamless` は数えない。`next-gen` は `next-generation` の中では数えず、`next-generation` として 1 件)。
  - 日本語 8 語は、そのままの文字列で照合する。
- 免除の条件は、次の 3 つがすべて揃うこと。
  1. ファイルが文書(`.md` か `llms.txt`)である。
  2. 一致がその行のインラインコードの中にあり、しかも中身が一致した語 1 つとちょうど同じである(前後の空白や他の語を含まない)。
     - インラインコードは CommonMark のコードスパンとして読む(`inlineCodeSpans`)。コードスパンの外の `\` は次の 1 文字をエスケープするので、`` \` `` は開きにならない。`k` 個続く `` ` `` は、後ろにちょうど `k` 個続く `` ` `` があるときだけ閉じる。閉じのない開きは、スパンを作らずに読み飛ばす。
     - 当初は `` ` `` の位置を 2 個ずつ組にしていた。そのため、エスケープした `` ` ``・2 連の `` ` ``・閉じのない `` ` `` があると偶奇がずれ、地の文の語まで免除していた(レビューの P1)。
     - 中身を語 1 つに限るのは、メタ文脈の語がある行で宣伝文全体を `` ` `` で囲む抜け道を塞ぐため。
     - タスクの指示は「中身を trim して語と一致」だった。しかし CommonMark では、``禁止語 \`xy` revolutionary `z` `` の `` ` revolutionary ` `` が正しくコードスパンになる(中身は空白付き)。trim するとこれを免除してしまい、指定の期待値(1 件検出)と食い違う。そこで trim はせず、完全一致に絞った。実物の文書の引用は、すべて空白なしの 1 語なので影響はない。
  3. 同じ行に「バズワード」「禁止語」「禁止表現」「禁止コピー」「避ける表現」「空疎な」のどれかがある。
  - TSX・TS・HTML は免除しない。地の文の語は、同じ行にメタ文脈の語があっても数える。
- 速さのため、前段の `copyCandidate` が UTF-8 のバイト列を 1 回だけ走査し、候補がないファイルと行は飛ばす。英語は語頭だけ、日本語は 3 バイト文字の先頭だけで比べる。最初に 28 語ぶん `hasAsciiCI`・`has` を回した版は `--repo .` に約 25 ms かかっていた。
- 自己検査(`copyCorpus` 22 例)の内訳:
  - 地の文の英語、大文字小文字の混在(`REVOLUTIONARY`・`Game-Changing`・`GameChanger`)、`seamlessly`・`synergies`。
  - 語の一部では数えない例。
  - ハイフン語と空白入りの語(`paradigm shift`)。
  - 日本語の誇張表現 8 語。
  - 禁止語一覧の引用行(`brand.md`・`llms.txt`)が免除される例。
  - インラインコードでもメタ文脈の語がなければ数える例。
  - エスケープした `` ` ``・閉じのない 2 連の `` ` `` があっても、地の文の `revolutionary` を 1 件数える例。
  - 2 連の `` ` `` のスパンと `\\` の後のスパンは免除する例。
  - メタ文脈の語がある行でも、複数語のインラインコード(`` `a seamless revolutionary app` ``)は 2 件数える例。
  - 別表記 6 語を数える例。
  - メタ文脈の語があっても地の文なら数える例(「黒ベタを禁止します」の行の `revolutionary` を含む)。
  - TSX と HTML では免除しない例、2 行にまたがる例、普通の日本語コピーで 0 件の例。
- 実ファイルでも陰性例を確かめた。一時コピーの `brand.md` 地の文に `seamless`、インラインコードだがメタ文脈の語がない `synergy`、`DESIGN.md` の禁止語一覧の行に地の文の `圧倒的`、`src/index.ts` に `` "`seamless` バズワード" `` を足すと、4 件ともファイルと行付きで検出した。同じ行の `` `disruptive` ``(メタ文脈の語あり)は免除された。

## 大文字のブランド名の走査の追加

- 対象に `brand.md`・`DESIGN.md`・`README.md` を足し、照合に `InnerFace` を足した。`README.md` は、無ければ飛ばす。
- 文書には環境変数名（例: `INNERFACE_DESIGN_DIR`）が入る場合がある。この 3 本に限り、直後が `_` で、その次が ASCII の大文字か数字の `INNERFACE`(環境変数名)は数えない。Markdown の斜体 `_INNERFACE_` や `INNERFACE_x` は数える。
  - `src/`・`dist/`・`tokens/`・`llms.txt`・`SKILL.md` の挙動は変えていない。既存の自己検査(`Innerface INNERFACE innerface` で 2 件)もそのまま通る。
  - 自己検査に `InnerFace` で 1 件の例を足した。環境変数名の例は、免除ありで 0 件、免除なしで 1 件になることを確かめている。`_INNERFACE_` と `INNERFACE_x` は免除ありでも 2 件、`INNERFACE_DESIGN_DIR`・`INNERFACE_2` は 0 件になる。

## 公理(30)

初版の 30 公理。拡張で足した 6 公理は、この節の後ろの「公理(拡張の 6)」に書いた。

1. **コントラスト `contrastValid`(5)**: pairCount(≥ 24)・allPairsMeetLevel・aiTagPairCount(= 4)・aiTagCompositedAA・twoLayerScopes
2. **Fluid `fluidValid`(5)**: spaceCountAndOrder(xs・sm・md・lg・xl、下限・上限とも狭義増加)・textCountAndOrder(body・h2・h1・display、同じく狭義増加)・boundsOrderedAndResponsive(`0 < min ≤ max`、`0 < slope`)・wcagZoom200Ratio(`2·max ≤ 5·min`)・outputsSynced
3. **光学トラッキング `trackingValid`(6)**: jaMonotone・enMonotone・jaKanjiFloor(`-200 ≤ jaDisplay`)・bodyZeroAndCaptionPositive・enTighterOrEqualJa・outputsSynced
4. **角丸とモーション `radiusAndMotionValid`(5)**: radius.exactThreeValues(3 個、0・8・999 px)・motion.fourStepCanonicalOrder(250・400・600・1200 ms)・motion.threeEasings・motion.reducedMotion1ms・motion.frostedAndAiTagCss
5. **反スロップ `antiSlopValid`(9)**: scannedEnoughFiles(≥ 11 ファイル、`:focus-visible` ≥ 10 規則)・noTransitionAll・noOmittedTransitionProp・noBorderLeftStrip・noNonStandardRadius・noUppercaseBrand・focusVisibleUsesToken・noLogoFlipOrLegacyMotion(ロゴ違反 0 かつ Dosis 0)・docsAndVideoTokensSynced

## 公理(拡張の 6)

5. **反スロップ `antiSlopValid`** の 10 番目: `slop.noBuzzwordsOrForbiddenCopy`(`buzzwordOrForbiddenCopyHits = 0` かつ `scannedCopyDocs ≥ 5`)
6. **OKLab 知覚色差 `oklabValid`(5)**:
   - `oklab.accentInventory`: 層 B・層 A ともアクセント 6 色以上(空のリストで空虚に真になるのを防ぐ)
   - `oklab.primaryCrossLayerSeparation`: 主色どうしの距離 ≥ 0.20
   - `oklab.allCrossLayerAccentsSeparated`: 層をまたぐアクセント全 36 組の距離 ≥ 0.15
   - `oklab.accentChromaFloor`: 全アクセントの彩度 ≥ 0.07
   - `oklab.surfaceInkDeltaL`: `bg-base`・`bg-surface` と `contrast-high` の `|ΔL|` ≥ 0.70、`contrast-medium` とは ≥ 0.50

`failedTokensAxioms` は `contrast.pairCount` のように「群.公理」の名前を、群の番号順(第 5 群の末尾が `slop.noBuzzwordsOrForbiddenCopy`、その後に `oklab.*`)で返す。

## 定理(12)

| # | 名前 | 内容 |
|---|---|---|
| 1 | `spec_consistent` | `canonicalWitness` が全公理を満たす(`decide +kernel`) |
| 2 | `low_contrast_pair_rejected` | 基準に届かない組が 1 つでもあれば不合格 |
| 3 | `low_contrast_aitag_rejected` | 合成面で AA に届かない AI-Tag が 1 つでもあれば不合格 |
| 4 | `fluid_wcag_zoom200_bound` | 合格なら全 clamp で `2·max ≤ 5·min` かつ `4·max ≤ 5·(2·min)` |
| 5 | `fluid_excess_ratio_rejected` | `2·max > 5·min` の clamp があれば不合格 |
| 6 | `tracking_signed_hierarchy` | 合格なら `en display ≤ ja display`、`-200 ≤ ja display < ja heading < 0 = ja body < ja caption` |
| 7 | `tracking_overtight_kanji_rejected` | `ja display < -200` なら不合格 |
| 8 | `tracking_non_monotone_rejected` | `ja display ≥ ja heading` か `en display > ja display` なら不合格 |
| 9 | `motion_strictly_increasing` | 合格なら `0 < short < moderate < long < very-long` |
| 10 | `slop_or_radius_or_reduce_rejected` | 角丸 ≠ 3、reduce で 1ms にならない、禁止表現 6 種のどれかがあれば不合格 |
| 11 | `evalTokensValid_iff` | 実行用判定器は `TokensSystemValid` と一致する |
| 12 | `failedTokensAxioms_empty_iff` | 失敗リストが空 ⇔ `TokensSystemValid` |
| 13 | `oklab_black_and_white_anchors` | 黒 → `⟨0, 0, 0⟩`、白 → `⟨1000000, 0, 0⟩`(`decide +kernel`) |
| 14 | `oklabDistSqE12_symm_and_self` | 距離の 2 乗は対称で、同じ色どうしは 0 |
| 15 | `cross_layer_oklab_collision_rejected` | 層をまたぐアクセントに距離 0.15 未満の組があれば不合格 |
| 16 | `primary_oklab_too_close_rejected` | 主色どうしの距離が 0.20 未満なら不合格 |
| 17 | `insufficient_oklab_deltaL_rejected` | 背景面と本文インクの明度差が基準(0.70 / 0.50)未満なら不合格 |
| 18 | `buzzword_or_forbidden_copy_rejected` | バズワード・誇張コピーが 1 件でもあれば不合格 |

補題 `natAbs_sub_comm'`(`(x - y).natAbs = (y - x).natAbs`、`omega`)は定理 14 で使う。

## 確かめたこと(2026-12-11 の拡張)

- **ビルド**: `rm -rf .lake/build && lake build` で `Build completed successfully (15 jobs)`。warning と error は 0。
- **sorry の確認**: `grep -rnE 'sorry|native_decide|admit|axiom' --include='*.lean' --exclude-dir=.lake specs/tokens-spec-lean` の該当は 0 件。
- **公理依存**: パッケージの外の一時ファイルから `lake env lean` で `#print axioms` を 18 定理と補題に掛けた。
  - 13 は公理に依存しない。
  - 16・17 は `propext` のみ。
  - 14・15・18 と補題は `propext`・`Quot.sound`。
  - 1〜12 は初版と同じ。
  - `sorryAx` と `Lean.ofReduceBool` はどの定理にも含まれない。
- **`check-tokens --demo`**: 14 例すべてで、合否と `failedAxioms` の中身が期待どおり。終了コード 0、95〜98 ms(5 回)。足した不良例は、それぞれ 1 公理だけで落ちる。
  - `layerAccentCollisionTrap`(層 B の `foam-light` を層 A の `foam-light` と同じ色にした)→ `oklab.allCrossLayerAccentsSeparated`
  - `lowOklabDeltaLTrap`(`contrast-high` を中間の灰 `⟨138, 138, 136⟩` にした)→ `oklab.surfaceInkDeltaL`
  - `buzzwordCopyTrap`(`buzzwordOrForbiddenCopyHits = 2`)→ `slop.noBuzzwordsOrForbiddenCopy`
  - 自己検査は、走査規則 22 例・コピー走査 22 例・補助 19 項目が期待どおり。補助項目には、OKLab の黒白・両層の主色・4096 色の精度、前段判定、`InnerFace`、環境変数名と斜体、コードスパンの区間を含む。
- **`check-tokens --repo .`**: PASS、終了コード 0。90〜92 ms(5 回、ビルド済み、`date +%s%N` で計測)。引数なしで起動して終わるだけで約 25 ms かかる。
  - 一度、自己検査用の 4096 色の比較を引数なしの定数にしたところ、実行ファイルの起動時に評価されて全モードが約 35 ms 遅くなった。そこで、段数を引数に取る関数にした。
- **実ファイルを壊して走査する**: 一時コピーで、層 B の `foam-light` を `cobalt-300` へ、`ink-600` を中間の灰へ変えた。あわせて、上のバズワードと `README.md` の `InnerFace` を足した。
  - 落ちた公理は `contrast.allPairsMeetLevel`・`slop.noUppercaseBrand`・`slop.docsAndVideoTokensSynced`・`slop.noBuzzwordsOrForbiddenCopy`・`oklab.allCrossLayerAccentsSeparated`・`oklab.surfaceInkDeltaL`。
  - 指摘は `tokens/tokens.json: OKLab b:foam-light と a:foam-light の距離 0.000000 < 0.15(2 層を取り違える)` や `OKLab bg-base と contrast-medium の明度差 0.340056 < 0.500000` の形で出る。
  - `INNERFACE_DESIGN_DIR` は数えなかった。
- **`tests/tokens.test.mjs`**: 2 番目のテストの一時コピーに `brand.md`・`DESIGN.md` を足した。期待する `failedAxioms` の 6 件は変わらない。同じテストの最後で `brand.md` を消し、終了コード 1 で `slop.noBuzzwordsOrForbiddenCopy` が落ちることも確かめる。テスト数は 7 のまま。
- **全体**: `npm run build`・`npm run build:brand`・`npm run test:tokens`(7/7)・`npm run test:brand`(15/15)は、すべて終了コード 0。`brand.md` を直したので、`brand/index.html` を作り直した。

## 確かめたこと(初版)

- **ビルド**: `rm -rf .lake/build && lake build` で `Build completed successfully (15 jobs)`。warning と error は 0。
- **sorry の確認**: `grep -rnE 'sorry|native_decide|admit' --include='*.lean' --exclude-dir=.lake specs/tokens-spec-lean` の該当は 0 件(小文字の `axiom` も 0 件)。
- **公理依存**: パッケージの外の一時ファイルから `lake env lean` で `#print axioms` を 12 定理に掛けた。パッケージには `#print` を残していない。結果は次のとおり。
  - `spec_consistent`・`evalTokensValid_iff`: `propext` のみ。
  - 2・3・6・7・8・10: `propext`・`Quot.sound`。
  - 4・5・9・12: `propext`・`Classical.choice`・`Quot.sound`(`omega` と `simp` 由来)。
  - `sorryAx` と `Lean.ofReduceBool` はどの定理にも含まれない。
- **`check-tokens --demo`**: 11 例すべてで、合否と `failedAxioms` の中身が期待どおり。終了コード 0。不良例はそれぞれ 1 公理だけで落ちる。
  - `canonicalWitness`: PASS
  - `lowContrastTrap` → `contrast.allPairsMeetLevel`
  - `aiTagLowContrastTrap` → `contrast.aiTagCompositedAA`
  - `fluidRatioTrap` → `fluid.wcagZoom200Ratio`
  - `kanjiCrushTrackingTrap`(-0.025em)→ `tracking.jaKanjiFloor`
  - `nonMonotoneTrackingTrap` → `tracking.jaMonotone`
  - `fourthRadiusTrap` → `radius.exactThreeValues`
  - `unreducedMotionTrap` → `motion.reducedMotion1ms`
  - `slopTransitionAllTrap` → `slop.noTransitionAll`
  - `uppercaseBrandTrap` → `slop.noUppercaseBrand`
  - `badFocusRingTrap` → `slop.focusVisibleUsesToken`
- **走査規則と旧テストの一致**: 22 例の良い文字列・悪い文字列を、旧 `tests/tokens.test.mjs` の正規表現(Node)と Lean の照合器の両方で数えた。4 分類(transition: all・プロパティ省略・左端の色帯・角丸)の件数はすべて一致した。同じ 22 例を `--demo` の自己検査に組み込んである。実物のリポジトリでも、走査ファイル数 32 と `:focus-visible` 規則数 12 が旧テストの数え方と一致した。
- **`check-tokens --repo .`**: PASS、終了コード 0。実行時間は 85〜86 ms(5 回、ビルド済み、`date +%s%N` で計測)。引数なしで起動して終わるだけでも約 30 ms かかるので、走査そのものは約 55 ms である。
  - 最初の版は約 1.5 秒かかっていた。区間ごとに計ると、次の 3 つが原因だった。
    - `has`(部分文字列の有無)が毎回 `Chars` へ展開していた。
    - Dosis 検査で `brand/index.html`(2.2 MB、base64 埋め込み)を `chars` で展開していた。
    - 照合器 `litAt` が位置ごとに `t.toList` を作っていた。
  - 直したこと:
    - `has` を組み込みの `String.contains` にした。
    - 大文字のブランド名と Dosis の検査は、まず部分文字列の有無で絞り、当たったファイルだけを `Chars` にして行番号を出す。
    - 大文字小文字を区別しない Dosis の前段判定は、UTF-8 のバイト列で ASCII だけを畳んで探す `hasAsciiCI` にした。`String.toLower` は 2.2 MB で約 2 秒かかるため使わない。多バイト文字のバイトは ASCII と一致しないので、結果は文字単位の比較と同じになる。
    - `litAt` はリストを作らずに文字を順にたどる。
  - 指摘の文言(ファイル・行)は変わらない。前段判定を通した陰性例でも、`brand/index.html:2091: DoSiS`・`src/index.ts:21: INNERFACE` のように同じ形で出ることを確かめた。`--out` で書き出した成果物は、`name` を除いて `canonicalWitness` と JSON が完全に一致した。
- **実ファイルを壊して走査する(`npm run test:tokens` の 2 番目)**: 一時ディレクトリに写したリポジトリに、次の 4 つを加えた。終了コード 1 で、落ちた公理はちょうど `contrast.allPairsMeetLevel`・`tracking.jaKanjiFloor`・`tracking.outputsSynced`・`slop.noTransitionAll`・`slop.noBorderLeftStrip`・`slop.noUppercaseBrand` の 6 つ。標準エラーには `src/styles/design-system.css:409: transition: all` のように、ファイルと行が出る。
  - `transition: all`・`border-left: 4px` と大文字のブランド名
  - `tracking.display = -0.03em`
  - コントラストの組 `air-soft on bg`
- **それ以外の分類も実ファイルで検出する**: 手元の一時コピーで次を加えた。落ちた公理は `motion.reducedMotion1ms`・`slop.noOmittedTransitionProp`・`slop.noNonStandardRadius`・`slop.focusVisibleUsesToken`・`slop.noLogoFlipOrLegacyMotion`・`slop.docsAndVideoTokensSynced` で、どれも指摘にファイルと行が付いた。
  - `dist/logo-motion.js`
  - slides の中の `Dosis`
  - `llms.txt` の要点 1 つの欠け
  - `video-tokens.json` への `/home/` の混入
  - `:focus-visible { outline: 2px solid red }`
  - `transition: 200ms`、`border-radius: 4px`、TSX の `rounded-lg`
  - `tokens.css` の 4 つめの角丸 `--if-radius-soft: 4px`
  - reduce の 1 項目を `2ms` に変更
- **全体**: `npm run build && npm run build:brand && npm run test:tokens && npm run test:brand && npm run test:slides && node scripts/capture-brand-guide.mjs` は終了コード 0。
  - test:tokens は 7/7、test:brand は 15/15。
  - test:slides は Node 17/17、Python 17/17。
  - ブランドガイドの撮影は「すべて合格」。

## 読み替えと、自分で置いた前提

1. **正規表現は旧テストを正とした。** タスクの文言より旧テストの正規表現が細かいところは、正規表現の意味(`\b`、`(?<![-\w])`、`/i` の有無、拡張子の集合、`[^;}]+` などの取り込み範囲)をそのまま文字単位の照合へ写した。
   - JS の `\s` は Unicode の空白を含むので、照合器の空白も同じ集合にした。
   - 件数は 1 ファイル 1 件ではなく出現ごとに数える。旧テストは真偽しか見ていないので、合否は変わらない。
   - 角丸の指摘は旧テストと同じく、同じ文言を 1 件にまとめる。
2. **層スコープの公理(`twoLayerScopes`)に、旧テストの層 A・B の検査をまとめた。**
   - 層 A: 10 変数の存在と、`color-scheme: light;` → cobalt の輪の順序を見る。
   - 層 B: emerald の主色、`color-scheme: light;` → emerald の輪 → `emerald-text` の AI-Tag 文字色の順序を見る。
   - どちらも、`foam.css` に同じセレクタがあることを確かめる。
3. **欧文の本文・注記のトラッキング**: `-latin` の値は display と heading にしかない。そこで `enBodyEmE4 := jaBodyEmE4`、`enCaptionEmE4 := jaCaptionEmE4` とした(タスクの指定どおり)。
4. **`tracking.outputsSynced` の割り当て**:
   - `cssHasLangEnSwitch` は「`tokens.css` に 6 変数がある」かつ「`:lang(en)` が `-latin` へ切り替える」。
   - `cssHasLangJaReset` は、`:lang(ja)` が `tokens.json` の和文値へ戻すこと。期待値は直書きせず `tokens.json` から取る。
5. **読めない入力は終了コード 2 にする。** 次の場合は、丸めたり 0 で埋めたりせずに 2 で終わる。
   - `tokens.json` の値が読めない: 小数 5 桁以上、`clamp()` の形でない、色の参照が解けない、角丸・時間が整数でない。
   - 走査に要るファイル(`dist/tokens.css` など)がない。
   - 一方、Fluid に知らない名前が足されたり、既知の名前が消えたりした場合は 2 にしない。成果物の並びに反映させて `*CountAndOrder` で落とす。
6. **旧テストの検査の行き先**:
   - 廃止したロゴアニメ: ファイル・exports・`primitive.logo-motion`・`motion.logo`・lockups・禁止文字列 → `logoFlipOrLegacyMotionHits`
   - Newsreader・フォント 3 点・Dosis → `dosisHits`
   - `package.json` の `files` / `exports`、`llms.txt` と `SKILL.md` の版・要点・frontmatter、`video-tokens.json` の中身と manifest・原版・ロゴ 16 本の照合 → `docsAndVideoTokensViolationHits`
7. **JS に残したもの、落としたもの**:
   - JS に残した: `video-tokens.json` の決定性とバイト一致(`OUTPUTS`)、`motion-tokens.js` の読み込みと値。
   - 落とした: 層のグラデの 4 色・4 位置の直書き。`video-tokens.json` ↔ `manifest.json` の一致は `check-tokens` が見る。manifest が生成する SVG の色と位置は `tests/brand.test.mjs` が直書きで見る。
   - `Main.lean` に移した: `tailwind-theme.css` の `--ease-if-motion-out:`・`--duration-if-motion-very-long:`・`--color-if-contrast-high:` の存在確認。欠けていれば `docsAndVideoTokensViolationHits` に数え、`dist/tailwind-theme.css: … がない` と指摘する。一時コピーで 2 つを壊し、`slop.docsAndVideoTokensSynced` で落ちることを確かめた。
8. **ブランド名の小文字化**: `src/foam/pixel-foam-core.js` 2 行目のコメントにあった `globalThis.InnerfacePixelFoam` を、「globalThis のスライド用名前空間」と書き換えた(タスクの指定)。コードの識別子は変えていない。
9. **ロゴの反転・180° 回転は `design-system.css` だけを見る**(旧テストとタスクの範囲どおり)。TSX の `style` に書いた `scaleY(-1)` は検出しない。

## まだ確かめていないこと

- `lake build` を Lean 4.36.0 以外で試していない(`lean-toolchain` で固定)。
- OKLab の浮動小数の参照値は、この機械の libm(`Float.pow`・`Float.cbrt`)と Python の倍精度でしか比べていない。
- OKLab のしきい値(0.20・0.15・0.07・0.70・0.50)は、タスクの指定値をそのまま使っている。知覚実験で決めた値ではない。
- `walkDir` がシンボリックリンク先のディレクトリをたどるかは確かめていない。テストの一時コピーは実体を写している。
- `--repo` に末尾が `/` のパスを渡したときの相対パスの表示は確かめていない(判定には影響しない)。

## 実行方法

```sh
export PATH="$HOME/.elan/bin:$PATH"
(cd specs/tokens-spec-lean && lake build)
specs/tokens-spec-lean/.lake/build/bin/check-tokens --demo
specs/tokens-spec-lean/.lake/build/bin/check-tokens --repo .                         # 0 = PASS、1 = REJECT、2 = 入力エラー
specs/tokens-spec-lean/.lake/build/bin/check-tokens --repo . --out <artifact.json>   # 組み立てた成果物を書き出す
specs/tokens-spec-lean/.lake/build/bin/check-tokens --json <artifact.json>
npm run test:tokens                                                                 # 上の --demo と --repo を呼ぶ
```
