# innerface ロゴ・ワードマーク制約仕様の Lean 4 形式化 報告

## v2 の追加(2026-12-09)

Round 1 のブラインドテストでは、48 案中 39 案が不合格だった。多くが B2B/SaaS の定番型に流れ、有機モチーフを使っていなかった。v2 ではこの 2 点を型で禁止・追跡できるようにした。v1 の 10 定理と CLI は互換のまま残している。

### 追加したもの

| 項目 | 内容 |
|---|---|
| `Reading` | 4 つの読みを追加: `roundedSquareBox`・`rotationalPetal`・`wifiArcs`・`splitBean` |
| `not6_notRound1Cliche` | 上の 4 つの読みを禁止する。`DesignValid` に加えた |
| `ExplorationTrack` | 3 値: `conceptualNonMotif`(モチーフ 0)・`singleMotif`(1)・`multiMotifCombo`(2 以上)。`isMotifGrounded` は後の 2 つを Track M とする |
| `isOrganicMotif`・`organicMotifCount` | 有機モチーフは `bubble`・`soapMembrane`・`cloud`・`flameSway`・`organicAlive`。同じモチーフが重複しても 1 と数える |
| `trackValid` | 申告したトラックとモチーフ数(0 / 1 / 2 以上)が一致すること。`DesignValid` に加えた。公理は計 13 |
| `PortfolioValid xs` | 次の 6 条件をすべて満たすこと(下の表) |
| `inferTrack` | 素材からトラックを決める。CLI が旧 JSON を読むときに使う |

`PortfolioValid xs` の条件:

| 条件 | 内容 |
|---|---|
| 全案の合格 | 全案が `DesignValid` |
| 件数 | 1 件以上 |
| Track M | 6 割以上 |
| 複合モチーフ | 1 案以上 |
| Track X | 2 割以上、かつ 1 案以上 |
| ワードマーク | `modernSerif` とサンセリフ(`geometricSans`・`humanistSans`・`roundedWarmSans`)が各 1 案以上 |

### 定理

- 定理 4 `mustNot_forces_distinctSymbolic` の仮定に not6 を加えた。読みが 12 種に増えても、`distinctSymbolic` しか残らないことは変わらない。
- 11 `rounded_square_box_rejected`: 角丸スクエア容器(縦横比 100・面密度 72)は寸法では合格圏だが、not6 で落ちる。
- 12 `motif_track_requires_organic_ingredient`: `c.track.isMotifGrounded = true → c.ingredients = [] → ¬ DesignValid c`
- 13 `non_motif_track_allows_empty_ingredients`
- 14 `portfolio_balanced_witness`: 5 案のポートフォリオが `PortfolioValid` を満たす。内訳は Track M 3 案(単一 2・複合 1)と Track X 2 案で、ワードマークは `modernSerif` と `roundedWarmSans` が混在する。
- 15 `trackValid_iff_inferTrack`: `trackValid c ↔ c.track = inferTrack c.ingredients`。0 / 1 / 2 以上の 3 モードを厳密に区別できることを示す。

計 15 定理で、`sorry`・`native_decide`・`admit` は 0 件。`#print axioms` で調べた依存は、全定理とも `propext`・`Classical.choice`・`Quot.sound` の部分集合だけだった。

### CLI

- `--json`: `track` のない v1 の JSON は、`inferTrack` で素材からトラックを補う。定理 15 により、補ったトラックは `trackValid` を常に満たす。
  - `runs/` の旧 JSON 3 本は、stdout・stderr・終了コードとも v1 と一致した(差分 0)。
- `--portfolio <配列.json>`: JSON 1 行を出す。項目は `count`・`motifCount`・`multiMotifCount`・`nonMotifCount`・`serifCount`・`sansCount`・`portfolioValid`・`invalidCandidates`(不合格案の名前と失敗公理)。
  - 終了コードは 0 が合格、1 が不合格、2 が JSON の誤り。合格・不合格・空配列・不正 JSON の 4 通りで確かめた。
- `--demo`: 追加の 2 罠(`roundedSquareBoxTrap` → not6、`emptyMotifTrap` → trackValid)とポートフォリオ 2 例を含め、全件が期待どおりで終了コードは 0。
- `check_svg_with_lean.py`: `--reading` に 4 種を足し、`--track` を追加した。`--track` は省略でき、省略時は CLI が補う。

### 検証

- `rm -rf .lake/build && lake build` は、15 ジョブが警告 0 で成功した。
- `lake exe check-logo --demo` の終了コードは 0。

### 読み替えと前提(v2)

1. **トラックは 2 値ではなく 3 値にした。** 作業中にコーディネーターから追加要望があった(モチーフなし・単一・複合)。そのため、ブリーフの `motifGrounded` は `isMotifGrounded`(単一か複合)として表した。
2. **旧 JSON の既定トラックは `conceptualNonMotif` 固定にしなかった。** 3 値モデルの `conceptualNonMotif` はモチーフ 0 を要求する。固定にすると、`bubble` を持つ旧 v3 の JSON に `trackValid` の失敗が加わり、v1 互換が崩れる。そこで素材から推定する方式にした。
3. **`PortfolioValid` はブラインドテストを含まない。** 基準は `DesignValid` である。納品判定は従来どおり、候補ごとの `FinalDeliveryValid` で行う。
4. **`customHybrid` はセリフにもサンセリフにも数えない。**
5. **Track X の「1 案以上」は、2 割条件と件数 > 0 から導ける。** 要望の文言どおりに残したため、冗長な条件になっている。

---

# v1 報告(参考)

## 結論

- 承認済み仕様(Must 6・Must NOT 5・任意素材・`DesignValid` / `FinalDeliveryValid`)を Lean 4.36.0 で形式化した。依存は `Init` だけで、Mathlib は使っていない。
- 求められた 9 定理はすべて証明済み。`sorry`・`native_decide`・`admit` は使っていない。
- `lake build` は終了コード 0、警告 0 で通る。クリーンビルドの実測は 6.4 秒(Lean 本体の JSON 部分とのリンクを含む)。
- `check_svg_with_lean.py` で旧 v3 シンボル(`symbol-master.svg`)を実測すると、縦横比は 58% だった。判定は **REJECTED** で、落ちた公理は `must2_squareMass`・`must3_surfaceForGrain`・`not1_notElongated`・`not2_notEightOrLetter` の 4 つ。

## 構成

| ファイル | 中身 |
|---|---|
| `InnerfaceLogoSpec/Spec.lean` | `BrandCore`、候補の型、11 公理、複合述語、`Decidable` instance、`evalDesignValid` / `failedAxioms` / `failedFinalAxioms`、4 つの実例 |
| `InnerfaceLogoSpec/Theorems.lean` | 定理 1〜9 と補助定理 9' |
| `Main.lean` | `check-logo` 実行ファイル(`Lean.Data.Json` を使うのはここだけ) |
| `check_svg_with_lean.py` | SVG を実測して JSON を作り、`check-logo` を呼ぶ |
| `runs/` | ヘルパーが書き出した候補 JSON |

## 確かめたこと

- **ビルド**: `rm -rf .lake/build && lake build` を実行し、`Build completed successfully (15 jobs)` を得た。warning と error はどちらも 0。
- **sorry の確認**: `grep -rn sorry --include='*.lean' --exclude-dir=.lake .` の該当は 0 件。`native_decide` と `admit` も 0 件。オプションなしの `grep -rn sorry .` では `_worker_spec.md` と、この `REPORT.md` の説明文だけが該当する。
- **公理依存**: `#print axioms` で 10 定理(9 定理と 9')を調べた。依存は `propext`・`Classical.choice`・`Quot.sound` の部分集合だけで、`sorryAx` と `Lean.ofReduceBool` は含まれない。
- **核の文言**: `coreProposition` と `jaPublicCopy` は `_worker_spec.md` と `grep -F` で完全一致を確認した。
- **`lake exe check-logo --demo`**: 4 例すべてで期待どおりの結果になり、終了コードは 0。
  - `sansWitness` / `serifWitness`: ACCEPTED
  - `legacyV3Candidate`: REJECTED(上の 4 公理)
  - `artisanSerifTrap`: REJECTED(`not3_notArtisanCafe`)
- **旧 v3 の実測**: `check_svg_with_lean.py` で `symbol-master.svg` を描画した。外接矩形は 602×1024px で、`aspectRatioPct=58`、`areaDensityPct=33`。v3 として申告した属性(`--reading digitEightOrGourd`、粒状グラデは未申告)と合わせて判定し、REJECTED、終了コード 1 になった。`svg_audit.py` の結果も同時に出力した。
- **合格側の確認**: 作業用の正円 SVG に全属性を申告して判定した。実測は縦横比 100、面密度 78 で、ACCEPTED、終了コード 0。
- **入力エラー**: 型の合わない JSON を渡すと、エラーメッセージを出して終了コード 2 で終わる。
- **その他の経路**: 正円 SVG で次の 2 通りを確かめた。
  - `--blind-test` を外すと、`designValid:true`・`finalDeliveryValid:false`・`failedAxioms:["blindTest"]` となり、終了コードは 1。
  - `--two-layer` を外し、`--ingredient foo`(custom)を足すと、`must6_systemExpandable` が出て終了コードは 1。`twoLayerMapping: null` と custom 素材の JSON が正しく読めることもここで確認した。

## 定理(`InnerfaceLogoSpec/Theorems.lean`)

1. `spec_consistent_sans`: 証人 `sansWitness` を使う。`decide +kernel` で証明した。
2. `spec_consistent_serif`: 証人 `serifWitness` を使う。モダンセリフを `tone = warmTech`・`paletteStyle = warmTech` と組めば、not3 と両立する。
3. `must2_implies_not1`: `omega` で証明した。
4. `mustNot_forces_distinctSymbolic`: `Reading` で場合分けした。
5. `legacy_v3_rejected`: 候補は 470×800、`aspectRatioPct = 58`、`areaDensityPct = 33`(実測)、`digitEightOrGourd`、粒状グラデは濁る。
6. `artisan_serif_trap_rejected`
7. `ingredients_are_optional`: `ingredients = []` の候補でも `DesignValid` になる。
8. `evalDesignValid_iff`: `decide_eq_true_iff` から直接出る。
9. `failedAxioms_empty_iff`
9'. `failedFinalAxioms_empty_iff`: `failedFinalAxioms c = [] ↔ FinalDeliveryValid c`(下の読み替え 1 を参照)。

## 実行方法

```sh
export PATH="$HOME/.elan/bin:$PATH"
lake build
lake exe check-logo --demo
lake exe check-logo --json runs/legacyV3.candidate.json
uv run check_svg_with_lean.py <svg> --reading <読み> --tone <調子> [--meaning "..." --grounded
    --grain-ok --monochrome --harmonizes --animatable --two-layer --pixelizable
    --min-legible-px 16 --blind-test --wordmark-family modernSerif --ingredient bubble ...]
```

`check-logo` は標準出力に JSON を 1 行、標準エラーに要約を出す。JSON の項目は `name`・`designValid`・`finalDeliveryValid`・`failedAxioms` の 4 つ。

## 仕様からの読み替えと、自分で置いた前提

1. **`failedAxioms` に `blindTest` を入れない。** 入れると、「DesignValid だがブラインドテスト未通過」の候補で定理 9 が偽になる。そこで次のように分けた。
   - `failedAxioms` は設計 11 公理だけを返す。定理 9 は仕様の文面どおりに証明した。
   - CLI が出す `failedAxioms` は、`blindTest` を足した `failedFinalAxioms` の値にした。こちらについては、`FinalDeliveryValid` との同値を定理 9' として証明した。
2. **`trim ≠ ""` は `isBlank s = false` に置き換えた。** `isBlank s` は `s.toList.all Char.isWhitespace` で定義した。
   - Lean 4.36 には `String.trim` がない。
   - 後継の `trimAscii` は、カーネル簡約(`decide`)の途中で止まる。
   - 意図した意味は「空白以外の文字が 1 つ以上ある」。同値性は証明していない。`#eval` で `trimAscii.isEmpty` と 7 例を照合し、すべて一致した。7 例は空文字・空白・タブ改行・前後空白付き・全角スペース・和文・`" \r\n"`。全角スペースは、どちらの式でも空白として扱われない。
3. **終了コード**: 0 は `failedFinalAxioms` が空のとき、つまり `FinalDeliveryValid` のとき。1 は不合格、2 は引数または JSON の誤り。`--demo` は、全例が期待どおりなら 0 を返す。
4. **仕様にない型は最小限にした。**
   - `PaletteStyle` は `warmTech | artisanCafe | neutralMono` の 3 つ。
   - `Tone` は `warmTech` と、禁止された 4 種だけ。
   - `Reading` は `distinctSymbolic` と、禁止された 7 種だけ。読みを 1 つでも足すと定理 4 が偽になるので、足していない。落とした 2 規則(細線だけ・意味のない抽象ブロブ)も、型にも公理にも入れていない。
   - `TwoLayerMapping` は `layerB` と `layerA` の文字列 2 つだけ。
5. **実例は抽象的な証人である。** `sansWitness` と `serifWitness` は、仕様を満たす候補が存在することを示すための値で、実在のデザイン案ではない。証人の 1 フレーズは「壊れそうな気持ちを受け止めて和らげる緩衝の膜」とした。
6. **実測の定義**: 長辺 1024px で描画し、alpha ≥ 128 の画素の外接矩形を使う。
   - `aspectRatioPct` は「幅×100÷高さ」の切り捨て。v3 は 470/800 = 58.75 なので 58 になる。
   - `areaDensityPct` は「塗り画素÷外接矩形」の四捨五入。
   - 描画には `cairosvg` を使う。入っていなければ `render_png.py` を使う。
7. **測れない属性**: 粒状グラデ、単色、ワードマークとの調和、動かせるか、2 層展開、ピクセル化、ブラインドテストはフラグで申告する。未申告なら false として扱う。`--min-legible-px` も未申告なら 9999 として扱い、不合格になるようにした。`--reading` と `--tone` は必須にした。

## まだ確かめていないこと

- `areaDensityPct` は、描画解像度とアンチエイリアスの影響で ±1 ほど揺れうる。正円で実測 78 となり、上限ちょうどだった。境界付近の候補では、解像度を変えて再測するとよい。
- 実在の SVG で判定したのは旧 v3 の `symbol-master.svg` だけである。このファイル内のコメントでは「公式シンボル v3(2026-12-09 確定)」となっている。ワードマーク(`wordmark-master.svg`)とシンボルを組み合わせた判定はしていない。
- Git リポジトリ内のファイルは変更していない。`svg_audit.py` と `render_png.py` は読み取り実行だけで、書き出しはすべてこのディレクトリ配下に置いた。
