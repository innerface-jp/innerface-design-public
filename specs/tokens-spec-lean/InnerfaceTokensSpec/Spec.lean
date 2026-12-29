/-!
# innerface デザイントークン検品仕様

`tokens/tokens.json` と、その生成物(`dist/`)・手書きの CSS / TSX が守る数理と静的制約を、
6 群 36 公理に写したもの。小数は整数へ拡大して持つ(rem・em・不透明度は 1 = 10000、
sRGB の線形値は 1 = 10^9、相対輝度は 1 = 10^13、OKLab は 1 = 10^6)。浮動小数は使わず、どの公理も
`Nat`・`Int`・`String`・`Bool`・`List` の比較なのでカーネルで決定できる。依存は Lean 4 の `Init` のみ。
-/

namespace InnerfaceTokensSpec

/-! ## 色とコントラスト -/

structure Rgb where
  r : Nat
  g : Nat
  b : Nat
  deriving DecidableEq, Repr

inductive ContrastLevel where
  | AA
  | AAA
  deriving DecidableEq, Repr

structure ContrastPair where
  label : String
  fg : Rgb
  bg : Rgb
  level : ContrastLevel
  deriving DecidableEq, Repr

/-- 半透明の `ai-tag-bg`(`tintRgb`・不透明度 `tintAlphaE4`)を `underBg` に重ねた面の上の `fg`。 -/
structure AiTagComposite where
  label : String
  fg : Rgb
  tintRgb : Rgb
  underBg : Rgb
  tintAlphaE4 : Nat
  deriving DecidableEq, Repr

/-- sRGB の 8 bit 値 `c` を線形化して 10^9 倍し、四捨五入した表(WCAG 2.x の式)。
`c ≤ 10` は `(c/255)/12.92`、`c ≥ 11` は `((c/255 + 0.055)/1.055)^2.4`。 -/
def srgbLinE9 : Array Nat := #[
  0, 303527, 607054, 910581, 1214108, 1517635, 1821162, 2124689,
  2428216, 2731743, 3035270, 3346536, 3676507, 4024717, 4391442, 4776953,
  5181517, 5605392, 6048833, 6512091, 6995410, 7499032, 8023193, 8568126,
  9134059, 9721217, 10329823, 10960094, 11612245, 12286488, 12983032, 13702083,
  14443844, 15208514, 15996293, 16807376, 17641954, 18500220, 19382361, 20288563,
  21219010, 22173885, 23153366, 24157632, 25186860, 26241222, 27320892, 28426040,
  29556834, 30713444, 31896033, 33104767, 34339807, 35601315, 36889450, 38204372,
  39546235, 40915197, 42311411, 43735029, 45186204, 46665086, 48171824, 49706566,
  51269458, 52860647, 54480276, 56128490, 57805430, 59511238, 61246054, 63010018,
  64803267, 66625939, 68478170, 70360096, 72271851, 74213568, 76185381, 78187422,
  80219820, 82282707, 84376212, 86500462, 88655586, 90841711, 93058963, 95307467,
  97587347, 99898728, 102241733, 104616484, 107023103, 109461711, 111932428, 114435374,
  116970668, 119538428, 122138772, 124771818, 127437680, 130136477, 132868322, 135633330,
  138431615, 141263291, 144128471, 147027266, 149959790, 152926152, 155926464, 158960835,
  162029376, 165132195, 168269400, 171441101, 174647404, 177888416, 181164244, 184474995,
  187820772, 191201683, 194617830, 198069320, 201556254, 205078736, 208636870, 212230757,
  215860500, 219526200, 223227957, 226965874, 230740049, 234550582, 238397574, 242281122,
  246201327, 250158285, 254152094, 258182853, 262250658, 266355605, 270497791, 274677312,
  278894263, 283148740, 287440838, 291770650, 296138271, 300543794, 304987314, 309468923,
  313988713, 318546778, 323143209, 327778098, 332451536, 337163615, 341914425, 346704056,
  351532600, 356400144, 361306780, 366252596, 371237680, 376262123, 381326011, 386429434,
  391572478, 396755231, 401977780, 407240212, 412542613, 417885071, 423267670, 428690497,
  434153636, 439657174, 445201195, 450785783, 456411023, 462077000, 467783796, 473531496,
  479320183, 485149940, 491020850, 496932995, 502886458, 508881321, 514917665, 520995573,
  527115126, 533276404, 539479489, 545724461, 552011402, 558340390, 564711506, 571124829,
  577580440, 584078418, 590618841, 597201788, 603827339, 610495571, 617206562, 623960392,
  630757136, 637596874, 644479682, 651405637, 658374817, 665387298, 672443157, 679542470,
  686685312, 693871761, 701101892, 708375780, 715693501, 723055129, 730460740, 737910409,
  745404210, 752942217, 760524505, 768151147, 775822218, 783537792, 791297940, 799102738,
  806952258, 814846572, 822785754, 830769877, 838799012, 846873232, 854992608, 863157213,
  871367119, 879622397, 887923118, 896269353, 904661174, 913098652, 921581856, 930110858,
  938685728, 947306537, 955973353, 964686248, 973445290, 982250550, 991102097, 1000000000]

/-- 相対輝度の 10^13 倍(0 〜 10^13)。係数は 0.2126・0.7152・0.0722 の 10^4 倍。 -/
def luminanceE13 (c : Rgb) : Nat :=
  2126 * srgbLinE9.getD c.r 0 + 7152 * srgbLinE9.getD c.g 0 + 722 * srgbLinE9.getD c.b 0

/-- 1 チャンネルのアルファ合成。`Math.round(a * fg + (1 - a) * bg)` と同じ値になる。 -/
def compositeChannel (alphaE4 fgCh bgCh : Nat) : Nat :=
  (alphaE4 * fgCh + (10000 - alphaE4) * bgCh + 5000) / 10000

def alphaComposite (tint : Rgb) (alphaE4 : Nat) (under : Rgb) : Rgb :=
  ⟨compositeChannel alphaE4 tint.r under.r, compositeChannel alphaE4 tint.g under.g,
   compositeChannel alphaE4 tint.b under.b⟩

/-- `(hi + 0.05) / (lo + 0.05) ≥ 4.5`(AA)または `≥ 7`(AAA)を、割り算なしで判定する。 -/
def meetsContrast (a b : Rgb) (lvl : ContrastLevel) : Bool :=
  let la := luminanceE13 a
  let lb := luminanceE13 b
  let hi := max la lb
  let lo := min la lb
  let off := 500000000000
  match lvl with
  | .AA => decide (2 * (hi + off) ≥ 9 * (lo + off))
  | .AAA => decide (hi + off ≥ 7 * (lo + off))

/-! ## OKLab(Björn Ottosson, 2020)の整数版

線形 sRGB(10^9 倍)に M1 の係数(10^10 倍)を掛けて 10 で割り、LMS を 10^18 倍の整数にする。
その三乗根(最近傍の整数)が 10^6 倍の非線形 LMS で、M2 の係数(10^10 倍)を掛けて 10^10 で割ると
10^6 倍の OKLab になる。黒は `⟨0, 0, 0⟩`、白は `⟨1000000, 0, 0⟩` にちょうどなる。 -/

structure OklabE6 where
  L : Int
  a : Int
  b : Int
  deriving DecidableEq, Repr

/-- `lo` から `2^k` 未満を足す範囲で、`r^3 ≤ x` を満たす最大の `r` を上の桁から決める。 -/
def cbrtFloorAux (x : Nat) : Nat → Nat → Nat
  | 0, lo => lo
  | k + 1, lo => cbrtFloorAux x k (if (lo + 2 ^ k) ^ 3 ≤ x then lo + 2 ^ k else lo)

/-- 最近傍の整数三乗根(`x < 2^60` で正しい。10^18 < 2^60)。床 `r` に対し、
`(r + 1/2)^3 ≤ x`、つまり `(2r + 1)^3 ≤ 8x` なら切り上げる。 -/
def icbrtRound (x : Nat) : Nat :=
  let r := cbrtFloorAux x 20 0
  if (2 * r + 1) ^ 3 ≤ 8 * x then r + 1 else r

/-- 符号付きの四捨五入除算(0.5 は 0 から遠い側へ)。 -/
def divRoundSigned (num : Int) (den : Nat) : Int :=
  match num with
  | .ofNat n => ((n + den / 2) / den : Nat)
  | .negSucc n => -(((n + 1 + den / 2) / den : Nat) : Int)

def toOklabE6 (c : Rgb) : OklabE6 :=
  let lr := srgbLinE9.getD c.r 0
  let lg := srgbLinE9.getD c.g 0
  let lb := srgbLinE9.getD c.b 0
  let lp : Int := icbrtRound ((4122214708 * lr + 5363325363 * lg + 514459929 * lb + 5) / 10)
  let mp : Int := icbrtRound ((2119034982 * lr + 6806995451 * lg + 1073969566 * lb + 5) / 10)
  let sp : Int := icbrtRound ((883024619 * lr + 2817188376 * lg + 6299787005 * lb + 5) / 10)
  ⟨divRoundSigned (2104542553 * lp + 7936177850 * mp - 40720468 * sp) 10000000000,
   divRoundSigned (19779984951 * lp - 24285922050 * mp + 4505937099 * sp) 10000000000,
   divRoundSigned (259040371 * lp + 7827717662 * mp - 8086757660 * sp) 10000000000⟩

/-- OKLab のユークリッド距離の 2 乗(10^12 倍)。平方根は取らない。 -/
def oklabDistSqE12 (c1 c2 : Rgb) : Nat :=
  let p := toOklabE6 c1
  let q := toOklabE6 c2
  (p.L - q.L).natAbs ^ 2 + (p.a - q.a).natAbs ^ 2 + (p.b - q.b).natAbs ^ 2

/-- 距離 ≥ `minDistE6 / 10^6` を、両辺を 2 乗して判定する。 -/
def meetsOklabDist (c1 c2 : Rgb) (minDistE6 : Nat) : Bool :=
  decide (oklabDistSqE12 c1 c2 ≥ minDistE6 * minDistE6)

/-- 明度差 `|ΔL|`(10^6 倍)。 -/
def oklabDeltaLE6 (c1 c2 : Rgb) : Nat := ((toOklabE6 c1).L - (toOklabE6 c2).L).natAbs

def meetsOklabDeltaL (c1 c2 : Rgb) (minDeltaLE6 : Nat) : Bool := decide (oklabDeltaLE6 c1 c2 ≥ minDeltaLE6)

/-- 彩度の 2 乗 `a^2 + b^2`(10^12 倍)。 -/
def oklabChromaSqE12 (c : Rgb) : Nat :=
  let p := toOklabE6 c
  p.a.natAbs ^ 2 + p.b.natAbs ^ 2

/-! ## 走査結果の記述 -/

structure ContrastSet where
  pairs : List ContrastPair
  aiTagComposites : List AiTagComposite
  /-- `dist/tokens.css` と `foam.css` に層 A のスコープがあり、`color-scheme: light`・10 変数・cobalt の輪を持つ。 -/
  hasLayerAScope : Bool
  /-- 層 B のスコープがあり、`color-scheme: light`・emerald の主色と輪・`emerald-text` の AI-Tag 文字色を持つ。 -/
  hasLayerBScope : Bool
  deriving DecidableEq, Repr

/-- `clamp(minRem, interceptRem + slopeVw, maxRem)`。rem・vw は 10^4 倍。 -/
structure FluidClamp where
  name : String
  minRemE4 : Nat
  interceptRemE4 : Nat
  slopeVwE4 : Nat
  maxRemE4 : Nat
  deriving DecidableEq, Repr

structure FluidSet where
  spaces : List FluidClamp
  texts : List FluidClamp
  tokensCssSynced : Bool
  tailwindSynced : Bool
  deriving DecidableEq, Repr

/-- 光学トラッキング(em の 10^4 倍)。`en*` は `:lang(en)` で効く値。 -/
structure TrackingScale where
  jaDisplayEmE4 : Int
  jaHeadingEmE4 : Int
  jaBodyEmE4 : Int
  jaCaptionEmE4 : Int
  enDisplayEmE4 : Int
  enHeadingEmE4 : Int
  enBodyEmE4 : Int
  enCaptionEmE4 : Int
  cssHasLangEnSwitch : Bool
  cssHasLangJaReset : Bool
  tailwindSynced : Bool
  videoTokensSynced : Bool
  deriving DecidableEq, Repr

structure RadiusMotion where
  radiusCount : Nat
  radiusNonePx : Nat
  radiusControlPx : Nat
  radiusPillPx : Nat
  shortMs : Nat
  moderateMs : Nat
  longMs : Nat
  veryLongMs : Nat
  easingCount : Nat
  tokensCssReducedAll1ms : Bool
  designSystemCssReducedAll1ms : Bool
  hasFrostedGlassRule : Bool
  hasFrostedFallbackRule : Bool
  hasAiTagRule : Bool
  deriving DecidableEq, Repr

/-- 静的走査の件数。`*Hits` は違反の件数(0 が合格)。 -/
structure SlopScan where
  scannedFiles : Nat
  focusVisibleRuleCount : Nat
  transitionAllHits : Nat
  omittedTransitionPropHits : Nat
  borderLeftStripHits : Nat
  nonStandardRadiusHits : Nat
  uppercaseBrandHits : Nat
  invalidFocusVisibleHits : Nat
  logoFlipOrLegacyMotionHits : Nat
  dosisHits : Nat
  docsAndVideoTokensViolationHits : Nat
  /-- 対外・正本文書と UI ソース(`src/`・`.storybook/` の ts / tsx)の空疎なバズワード・誇張コピーの件数。 -/
  buzzwordOrForbiddenCopyHits : Nat
  /-- 走査した必須の対外・正本文書の数(`brand.md`・`DESIGN.md`・`llms.txt`・`SKILL.md`・`brand/guide-template.html`)。
  任意の `README.md`・`specs/README.md` は走査するが数えない。 -/
  scannedCopyDocs : Nat
  deriving DecidableEq, Repr

/-- OKLab で比べる色(`tokens/tokens.json` の解決済み Semantic)。アクセントは 6 役
(`primary`・`accent-text`・`air-strong`・`air-soft`・`foam-main`・`foam-light`)。 -/
structure OklabSet where
  layerBPrimary : Rgb
  layerAPrimary : Rgb
  layerBAccents : List (String × Rgb)
  layerAAccents : List (String × Rgb)
  bgBase : Rgb
  bgSurface : Rgb
  inkHigh : Rgb
  inkMedium : Rgb
  deriving DecidableEq, Repr

structure TokensArtifact where
  name : String
  contrast : ContrastSet
  fluid : FluidSet
  tracking : TrackingScale
  radiusMotion : RadiusMotion
  slop : SlopScan
  oklab : OklabSet
  deriving DecidableEq, Repr

/-- 隣り合う項目どうしで `minRemE4` と `maxRemE4` がともに狭義に増える。 -/
def strictlyAscending : List FluidClamp → Bool
  | a :: b :: rest => decide (a.minRemE4 < b.minRemE4 ∧ a.maxRemE4 < b.maxRemE4) && strictlyAscending (b :: rest)
  | _ => true

/-! ## 1. コントラスト(5) -/

section Rules
variable (a : TokensArtifact)

def contrast_pairCount : Prop := a.contrast.pairs.length ≥ 24
def contrast_allPairsMeetLevel : Prop :=
  a.contrast.pairs.all (fun p => meetsContrast p.fg p.bg p.level) = true
def contrast_aiTagPairCount : Prop := a.contrast.aiTagComposites.length = 4
def contrast_aiTagCompositedAA : Prop :=
  a.contrast.aiTagComposites.all
    (fun t => meetsContrast t.fg (alphaComposite t.tintRgb t.tintAlphaE4 t.underBg) .AA) = true
def contrast_twoLayerScopes : Prop :=
  a.contrast.hasLayerAScope = true ∧ a.contrast.hasLayerBScope = true

/-! ## 2. Fluid(5) -/

def fluid_spaceCountAndOrder : Prop :=
  a.fluid.spaces.map (·.name) = ["xs", "sm", "md", "lg", "xl"] ∧ strictlyAscending a.fluid.spaces = true
def fluid_textCountAndOrder : Prop :=
  a.fluid.texts.map (·.name) = ["body", "h2", "h1", "display"] ∧ strictlyAscending a.fluid.texts = true
def fluid_boundsOrderedAndResponsive : Prop :=
  (a.fluid.spaces ++ a.fluid.texts).all
    (fun f => decide (0 < f.minRemE4 ∧ f.minRemE4 ≤ f.maxRemE4 ∧ 0 < f.slopeVwE4)) = true
/-- 上限 ÷ 下限 ≤ 2.5。200% に拡大しても下限側の 2 倍が上限を超えず、WCAG 1.4.4 を満たす。 -/
def fluid_wcagZoom200Ratio : Prop :=
  (a.fluid.spaces ++ a.fluid.texts).all (fun f => decide (2 * f.maxRemE4 ≤ 5 * f.minRemE4)) = true
def fluid_outputsSynced : Prop := a.fluid.tokensCssSynced = true ∧ a.fluid.tailwindSynced = true

/-! ## 3. 光学トラッキング(6) -/

def tracking_jaMonotone : Prop :=
  a.tracking.jaDisplayEmE4 < a.tracking.jaHeadingEmE4 ∧ a.tracking.jaHeadingEmE4 < a.tracking.jaBodyEmE4 ∧
    a.tracking.jaBodyEmE4 < a.tracking.jaCaptionEmE4
def tracking_enMonotone : Prop :=
  a.tracking.enDisplayEmE4 < a.tracking.enHeadingEmE4 ∧ a.tracking.enHeadingEmE4 < a.tracking.enBodyEmE4 ∧
    a.tracking.enBodyEmE4 < a.tracking.enCaptionEmE4
/-- palt 併用で漢字が潰れない上限 -0.02em。 -/
def tracking_jaKanjiFloor : Prop := -200 ≤ a.tracking.jaDisplayEmE4
def tracking_bodyZeroAndCaptionPositive : Prop :=
  a.tracking.jaBodyEmE4 = 0 ∧ a.tracking.enBodyEmE4 = 0 ∧ 0 < a.tracking.jaCaptionEmE4 ∧
    0 < a.tracking.enCaptionEmE4
def tracking_enTighterOrEqualJa : Prop :=
  a.tracking.enDisplayEmE4 ≤ a.tracking.jaDisplayEmE4 ∧ a.tracking.enHeadingEmE4 ≤ a.tracking.jaHeadingEmE4 ∧
    a.tracking.enBodyEmE4 ≤ a.tracking.jaBodyEmE4 ∧ a.tracking.enCaptionEmE4 ≤ a.tracking.jaCaptionEmE4
def tracking_outputsSynced : Prop :=
  a.tracking.cssHasLangEnSwitch = true ∧ a.tracking.cssHasLangJaReset = true ∧
    a.tracking.tailwindSynced = true ∧ a.tracking.videoTokensSynced = true

/-! ## 4. 角丸とモーション(5) -/

def radius_exactThreeValues : Prop :=
  a.radiusMotion.radiusCount = 3 ∧ a.radiusMotion.radiusNonePx = 0 ∧ a.radiusMotion.radiusControlPx = 8 ∧
    a.radiusMotion.radiusPillPx = 999
def motion_fourStepCanonicalOrder : Prop :=
  a.radiusMotion.shortMs = 250 ∧ a.radiusMotion.moderateMs = 400 ∧ a.radiusMotion.longMs = 600 ∧
    a.radiusMotion.veryLongMs = 1200
def motion_threeEasings : Prop := a.radiusMotion.easingCount = 3
def motion_reducedMotion1ms : Prop :=
  a.radiusMotion.tokensCssReducedAll1ms = true ∧ a.radiusMotion.designSystemCssReducedAll1ms = true
def motion_frostedAndAiTagCss : Prop :=
  a.radiusMotion.hasFrostedGlassRule = true ∧ a.radiusMotion.hasFrostedFallbackRule = true ∧
    a.radiusMotion.hasAiTagRule = true

/-! ## 5. 反スロップ静的走査(10) -/

def slop_scannedEnoughFiles : Prop := a.slop.scannedFiles ≥ 11 ∧ a.slop.focusVisibleRuleCount ≥ 10
def slop_noTransitionAll : Prop := a.slop.transitionAllHits = 0
def slop_noOmittedTransitionProp : Prop := a.slop.omittedTransitionPropHits = 0
def slop_noBorderLeftStrip : Prop := a.slop.borderLeftStripHits = 0
def slop_noNonStandardRadius : Prop := a.slop.nonStandardRadiusHits = 0
def slop_noUppercaseBrand : Prop := a.slop.uppercaseBrandHits = 0
def slop_focusVisibleUsesToken : Prop := a.slop.invalidFocusVisibleHits = 0
def slop_noLogoFlipOrLegacyMotion : Prop := a.slop.logoFlipOrLegacyMotionHits = 0 ∧ a.slop.dosisHits = 0
def slop_docsAndVideoTokensSynced : Prop := a.slop.docsAndVideoTokensViolationHits = 0
/-- 空疎なバズワード・誇張コピーが 0 件で、対外・正本文書を 5 本以上走査した。 -/
def slop_noBuzzwordsOrForbiddenCopy : Prop :=
  a.slop.buzzwordOrForbiddenCopyHits = 0 ∧ a.slop.scannedCopyDocs ≥ 5

/-! ## 6. OKLab 知覚色差(5) -/

/-- アクセントが両層とも 6 色以上(空のリストで下の `all` が空虚に真になるのを防ぐ)。 -/
def oklab_accentInventory : Prop := a.oklab.layerBAccents.length ≥ 6 ∧ a.oklab.layerAAccents.length ≥ 6
/-- 層 B と層 A の主色の距離 ≥ 0.20。 -/
def oklab_primaryCrossLayerSeparation : Prop :=
  meetsOklabDist a.oklab.layerBPrimary a.oklab.layerAPrimary 200000 = true
/-- 層 B と層 A のアクセントの全組で距離 ≥ 0.15(2 層を取り違えない)。 -/
def oklab_allCrossLayerAccentsSeparated : Prop :=
  a.oklab.layerBAccents.all (fun b => a.oklab.layerAAccents.all (fun c => meetsOklabDist b.2 c.2 150000)) = true
/-- 両層の全アクセントの彩度 C ≥ 0.07(無彩色に退化しない)。 -/
def oklab_accentChromaFloor : Prop :=
  (a.oklab.layerBAccents ++ a.oklab.layerAAccents).all (fun c => decide (oklabChromaSqE12 c.2 ≥ 70000 * 70000)) = true
/-- 背景面と本文インクの明度差: `contrast-high` は ≥ 0.70、`contrast-medium` は ≥ 0.50。 -/
def oklab_surfaceInkDeltaL : Prop :=
  meetsOklabDeltaL a.oklab.bgBase a.oklab.inkHigh 700000 = true ∧
  meetsOklabDeltaL a.oklab.bgSurface a.oklab.inkHigh 700000 = true ∧
  meetsOklabDeltaL a.oklab.bgBase a.oklab.inkMedium 500000 = true ∧
  meetsOklabDeltaL a.oklab.bgSurface a.oklab.inkMedium 500000 = true

end Rules

/-! ## 群と複合述語 -/

def contrastValid (a : TokensArtifact) : Prop :=
  contrast_pairCount a ∧ contrast_allPairsMeetLevel a ∧ contrast_aiTagPairCount a ∧
  contrast_aiTagCompositedAA a ∧ contrast_twoLayerScopes a

def fluidValid (a : TokensArtifact) : Prop :=
  fluid_spaceCountAndOrder a ∧ fluid_textCountAndOrder a ∧ fluid_boundsOrderedAndResponsive a ∧
  fluid_wcagZoom200Ratio a ∧ fluid_outputsSynced a

def trackingValid (a : TokensArtifact) : Prop :=
  tracking_jaMonotone a ∧ tracking_enMonotone a ∧ tracking_jaKanjiFloor a ∧
  tracking_bodyZeroAndCaptionPositive a ∧ tracking_enTighterOrEqualJa a ∧ tracking_outputsSynced a

def radiusAndMotionValid (a : TokensArtifact) : Prop :=
  radius_exactThreeValues a ∧ motion_fourStepCanonicalOrder a ∧ motion_threeEasings a ∧
  motion_reducedMotion1ms a ∧ motion_frostedAndAiTagCss a

def antiSlopValid (a : TokensArtifact) : Prop :=
  slop_scannedEnoughFiles a ∧ slop_noTransitionAll a ∧ slop_noOmittedTransitionProp a ∧
  slop_noBorderLeftStrip a ∧ slop_noNonStandardRadius a ∧ slop_noUppercaseBrand a ∧
  slop_focusVisibleUsesToken a ∧ slop_noLogoFlipOrLegacyMotion a ∧ slop_docsAndVideoTokensSynced a ∧
  slop_noBuzzwordsOrForbiddenCopy a

def oklabValid (a : TokensArtifact) : Prop :=
  oklab_accentInventory a ∧ oklab_primaryCrossLayerSeparation a ∧ oklab_allCrossLayerAccentsSeparated a ∧
  oklab_accentChromaFloor a ∧ oklab_surfaceInkDeltaL a

def TokensSystemValid (a : TokensArtifact) : Prop :=
  contrastValid a ∧ fluidValid a ∧ trackingValid a ∧ radiusAndMotionValid a ∧ antiSlopValid a ∧ oklabValid a

section Decidable
variable (a : TokensArtifact)
instance : Decidable (contrast_pairCount a) := inferInstanceAs (Decidable (_ ≥ _))
instance : Decidable (contrast_allPairsMeetLevel a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (contrast_aiTagPairCount a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (contrast_aiTagCompositedAA a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (contrast_twoLayerScopes a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (fluid_spaceCountAndOrder a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (fluid_textCountAndOrder a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (fluid_boundsOrderedAndResponsive a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (fluid_wcagZoom200Ratio a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (fluid_outputsSynced a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (tracking_jaMonotone a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (tracking_enMonotone a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (tracking_jaKanjiFloor a) := inferInstanceAs (Decidable (_ ≤ _))
instance : Decidable (tracking_bodyZeroAndCaptionPositive a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (tracking_enTighterOrEqualJa a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (tracking_outputsSynced a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (radius_exactThreeValues a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (motion_fourStepCanonicalOrder a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (motion_threeEasings a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (motion_reducedMotion1ms a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (motion_frostedAndAiTagCss a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (slop_scannedEnoughFiles a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (slop_noTransitionAll a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noOmittedTransitionProp a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noBorderLeftStrip a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noNonStandardRadius a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noUppercaseBrand a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_focusVisibleUsesToken a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noLogoFlipOrLegacyMotion a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (slop_docsAndVideoTokensSynced a) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (slop_noBuzzwordsOrForbiddenCopy a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (oklab_accentInventory a) := by unfold oklab_accentInventory; infer_instance
instance : Decidable (oklab_primaryCrossLayerSeparation a) := by unfold oklab_primaryCrossLayerSeparation; infer_instance
instance : Decidable (oklab_allCrossLayerAccentsSeparated a) := by unfold oklab_allCrossLayerAccentsSeparated; infer_instance
instance : Decidable (oklab_accentChromaFloor a) := by unfold oklab_accentChromaFloor; infer_instance
instance : Decidable (oklab_surfaceInkDeltaL a) := by unfold oklab_surfaceInkDeltaL; infer_instance
instance : Decidable (contrastValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (fluidValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (trackingValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (radiusAndMotionValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (antiSlopValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (oklabValid a) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (TokensSystemValid a) := inferInstanceAs (Decidable (_ ∧ _))
end Decidable

/-! ## 実行用の判定器 -/

def evalTokensValid (a : TokensArtifact) : Bool := decide (TokensSystemValid a)

/-- 公理名と判定結果の組。順序は群の番号順。 -/
def tokensChecks (a : TokensArtifact) : List (String × Bool) :=
  [ ("contrast.pairCount", decide (contrast_pairCount a)),
    ("contrast.allPairsMeetLevel", decide (contrast_allPairsMeetLevel a)),
    ("contrast.aiTagPairCount", decide (contrast_aiTagPairCount a)),
    ("contrast.aiTagCompositedAA", decide (contrast_aiTagCompositedAA a)),
    ("contrast.twoLayerScopes", decide (contrast_twoLayerScopes a)),
    ("fluid.spaceCountAndOrder", decide (fluid_spaceCountAndOrder a)),
    ("fluid.textCountAndOrder", decide (fluid_textCountAndOrder a)),
    ("fluid.boundsOrderedAndResponsive", decide (fluid_boundsOrderedAndResponsive a)),
    ("fluid.wcagZoom200Ratio", decide (fluid_wcagZoom200Ratio a)),
    ("fluid.outputsSynced", decide (fluid_outputsSynced a)),
    ("tracking.jaMonotone", decide (tracking_jaMonotone a)),
    ("tracking.enMonotone", decide (tracking_enMonotone a)),
    ("tracking.jaKanjiFloor", decide (tracking_jaKanjiFloor a)),
    ("tracking.bodyZeroAndCaptionPositive", decide (tracking_bodyZeroAndCaptionPositive a)),
    ("tracking.enTighterOrEqualJa", decide (tracking_enTighterOrEqualJa a)),
    ("tracking.outputsSynced", decide (tracking_outputsSynced a)),
    ("radius.exactThreeValues", decide (radius_exactThreeValues a)),
    ("motion.fourStepCanonicalOrder", decide (motion_fourStepCanonicalOrder a)),
    ("motion.threeEasings", decide (motion_threeEasings a)),
    ("motion.reducedMotion1ms", decide (motion_reducedMotion1ms a)),
    ("motion.frostedAndAiTagCss", decide (motion_frostedAndAiTagCss a)),
    ("slop.scannedEnoughFiles", decide (slop_scannedEnoughFiles a)),
    ("slop.noTransitionAll", decide (slop_noTransitionAll a)),
    ("slop.noOmittedTransitionProp", decide (slop_noOmittedTransitionProp a)),
    ("slop.noBorderLeftStrip", decide (slop_noBorderLeftStrip a)),
    ("slop.noNonStandardRadius", decide (slop_noNonStandardRadius a)),
    ("slop.noUppercaseBrand", decide (slop_noUppercaseBrand a)),
    ("slop.focusVisibleUsesToken", decide (slop_focusVisibleUsesToken a)),
    ("slop.noLogoFlipOrLegacyMotion", decide (slop_noLogoFlipOrLegacyMotion a)),
    ("slop.docsAndVideoTokensSynced", decide (slop_docsAndVideoTokensSynced a)),
    ("slop.noBuzzwordsOrForbiddenCopy", decide (slop_noBuzzwordsOrForbiddenCopy a)),
    ("oklab.accentInventory", decide (oklab_accentInventory a)),
    ("oklab.primaryCrossLayerSeparation", decide (oklab_primaryCrossLayerSeparation a)),
    ("oklab.allCrossLayerAccentsSeparated", decide (oklab_allCrossLayerAccentsSeparated a)),
    ("oklab.accentChromaFloor", decide (oklab_accentChromaFloor a)),
    ("oklab.surfaceInkDeltaL", decide (oklab_surfaceInkDeltaL a)) ]

/-- 満たさない公理(36 項目)の名前。 -/
def failedTokensAxioms (a : TokensArtifact) : List String :=
  ((tokensChecks a).filter (fun p => !p.2)).map Prod.fst

/-! ## 実例 -/

/-- innerface v2.0 の実値(`tokens/tokens.json` の 24 組・AI-Tag 4 面・Fluid・トラッキング・角丸・モーション・OKLab の 16 色)。
`check-tokens --repo .` が組み立てる成果物と一致する(`name` を除く。走査件数 32 ファイル・`:focus-visible` 12 規則・
必須の対外・正本文書 5 本も実測値)。 -/
def canonicalWitness : TokensArtifact where
  name := "canonicalWitness"
  contrast := {
    pairs := [
      { label := "a: fg on bg", fg := ⟨20, 20, 19⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "a: fg-muted on bg", fg := ⟨76, 74, 69⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "a: accent-text on bg", fg := ⟨17, 72, 200⟩, bg := ⟨246, 246, 245⟩, level := .AA },
      { label := "a: primary-fg on primary", fg := ⟨255, 255, 255⟩, bg := ⟨17, 72, 200⟩, level := .AAA },
      { label := "a: primary-fg on primary-hover", fg := ⟨255, 255, 255⟩, bg := ⟨13, 58, 163⟩, level := .AAA },
      { label := "a: primary-fg on primary-active", fg := ⟨255, 255, 255⟩, bg := ⟨9, 45, 128⟩, level := .AAA },
      { label := "a: danger-fg on danger", fg := ⟨255, 255, 255⟩, bg := ⟨184, 46, 94⟩, level := .AA },
      { label := "a: danger-fg on danger-hover", fg := ⟨255, 255, 255⟩, bg := ⟨160, 39, 79⟩, level := .AAA },
      { label := "a: danger-fg on danger-active", fg := ⟨255, 255, 255⟩, bg := ⟨138, 33, 68⟩, level := .AAA },
      { label := "b: fg on bg", fg := ⟨20, 20, 19⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "b: accent-text on bg", fg := ⟨13, 110, 83⟩, bg := ⟨246, 246, 245⟩, level := .AA },
      { label := "b: primary-fg on primary", fg := ⟨255, 255, 255⟩, bg := ⟨15, 115, 86⟩, level := .AA },
      { label := "b: primary-fg on primary-hover", fg := ⟨255, 255, 255⟩, bg := ⟨12, 95, 71⟩, level := .AAA },
      { label := "b: primary-fg on primary-active", fg := ⟨255, 255, 255⟩, bg := ⟨10, 80, 60⟩, level := .AAA },
      { label := "b: danger-fg on danger", fg := ⟨255, 255, 255⟩, bg := ⟨184, 46, 94⟩, level := .AA },
      { label := "primitive: gold-700 on paper-50", fg := ⟨148, 98, 0⟩, bg := ⟨246, 246, 245⟩, level := .AA },
      { label := "a: contrast-high on bg-base", fg := ⟨20, 20, 19⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "b: contrast-high on bg-base", fg := ⟨20, 20, 19⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "a: contrast-medium on bg-base", fg := ⟨76, 74, 69⟩, bg := ⟨246, 246, 245⟩, level := .AAA },
      { label := "a: contrast-high on bg-surface", fg := ⟨20, 20, 19⟩, bg := ⟨255, 255, 255⟩, level := .AAA },
      { label := "a: ai-tag-fg on bg-base", fg := ⟨17, 72, 200⟩, bg := ⟨246, 246, 245⟩, level := .AA },
      { label := "b: ai-tag-fg on bg-base", fg := ⟨13, 110, 83⟩, bg := ⟨246, 246, 245⟩, level := .AA },
      { label := "a: ai-tag-fg on bg-surface", fg := ⟨17, 72, 200⟩, bg := ⟨255, 255, 255⟩, level := .AA },
      { label := "b: ai-tag-fg on bg-surface", fg := ⟨13, 110, 83⟩, bg := ⟨255, 255, 255⟩, level := .AA } ],
    aiTagComposites := [
      { label := "a: ai-tag-fg on ai-tag-bg + bg-base", fg := ⟨17, 72, 200⟩, tintRgb := ⟨17, 72, 200⟩, underBg := ⟨246, 246, 245⟩, tintAlphaE4 := 900 },
      { label := "a: ai-tag-fg on ai-tag-bg + bg-surface", fg := ⟨17, 72, 200⟩, tintRgb := ⟨17, 72, 200⟩, underBg := ⟨255, 255, 255⟩, tintAlphaE4 := 900 },
      { label := "b: ai-tag-fg on ai-tag-bg + bg-base", fg := ⟨13, 110, 83⟩, tintRgb := ⟨15, 115, 86⟩, underBg := ⟨246, 246, 245⟩, tintAlphaE4 := 900 },
      { label := "b: ai-tag-fg on ai-tag-bg + bg-surface", fg := ⟨13, 110, 83⟩, tintRgb := ⟨15, 115, 86⟩, underBg := ⟨255, 255, 255⟩, tintAlphaE4 := 900 } ],
    hasLayerAScope := true
    hasLayerBScope := true }
  fluid := {
    spaces := [
      { name := "xs", minRemE4 := 5000, interceptRemE4 := 4200, slopeVwE4 := 3700, maxRemE4 := 7500 },
      { name := "sm", minRemE4 := 7500, interceptRemE4 := 6700, slopeVwE4 := 3700, maxRemE4 := 10000 },
      { name := "md", minRemE4 := 10000, interceptRemE4 := 8300, slopeVwE4 := 7400, maxRemE4 := 15000 },
      { name := "lg", minRemE4 := 15000, interceptRemE4 := 11700, slopeVwE4 := 14800, maxRemE4 := 25000 },
      { name := "xl", minRemE4 := 20000, interceptRemE4 := 13300, slopeVwE4 := 29600, maxRemE4 := 40000 } ]
    texts := [
      { name := "body", minRemE4 := 9375, interceptRemE4 := 8900, slopeVwE4 := 1900, maxRemE4 := 10625 },
      { name := "h2", minRemE4 := 12500, interceptRemE4 := 10400, slopeVwE4 := 9300, maxRemE4 := 18750 },
      { name := "h1", minRemE4 := 16250, interceptRemE4 := 12500, slopeVwE4 := 16700, maxRemE4 := 25000 },
      { name := "display", minRemE4 := 20000, interceptRemE4 := 13300, slopeVwE4 := 29600, maxRemE4 := 35000 } ]
    tokensCssSynced := true
    tailwindSynced := true }
  tracking := {
    jaDisplayEmE4 := -200, jaHeadingEmE4 := -150, jaBodyEmE4 := 0, jaCaptionEmE4 := 200,
    enDisplayEmE4 := -300, enHeadingEmE4 := -200, enBodyEmE4 := 0, enCaptionEmE4 := 200,
    cssHasLangEnSwitch := true, cssHasLangJaReset := true, tailwindSynced := true, videoTokensSynced := true }
  radiusMotion := {
    radiusCount := 3, radiusNonePx := 0, radiusControlPx := 8, radiusPillPx := 999,
    shortMs := 250, moderateMs := 400, longMs := 600, veryLongMs := 1200, easingCount := 3,
    tokensCssReducedAll1ms := true, designSystemCssReducedAll1ms := true,
    hasFrostedGlassRule := true, hasFrostedFallbackRule := true, hasAiTagRule := true }
  slop := {
    scannedFiles := 32, focusVisibleRuleCount := 12, transitionAllHits := 0, omittedTransitionPropHits := 0,
    borderLeftStripHits := 0, nonStandardRadiusHits := 0, uppercaseBrandHits := 0, invalidFocusVisibleHits := 0,
    logoFlipOrLegacyMotionHits := 0, dosisHits := 0, docsAndVideoTokensViolationHits := 0,
    buzzwordOrForbiddenCopyHits := 0, scannedCopyDocs := 5 }
  oklab := {
    layerBPrimary := ⟨15, 115, 86⟩
    layerAPrimary := ⟨17, 72, 200⟩
    layerBAccents := [("b:primary", ⟨15, 115, 86⟩), ("b:accent-text", ⟨13, 110, 83⟩), ("b:air-strong", ⟨18, 141, 107⟩),
      ("b:air-soft", ⟨70, 188, 152⟩), ("b:foam-main", ⟨228, 74, 126⟩), ("b:foam-light", ⟨247, 154, 184⟩)]
    layerAAccents := [("a:primary", ⟨17, 72, 200⟩), ("a:accent-text", ⟨17, 72, 200⟩), ("a:air-strong", ⟨245, 184, 0⟩),
      ("a:air-soft", ⟨255, 218, 71⟩), ("a:foam-main", ⟨22, 93, 255⟩), ("a:foam-light", ⟨134, 174, 255⟩)]
    bgBase := ⟨246, 246, 245⟩
    bgSurface := ⟨255, 255, 255⟩
    inkHigh := ⟨20, 20, 19⟩
    inkMedium := ⟨76, 74, 69⟩ }

/-- 最初の組(層 A の本文色)を地色と同じ色にした。 -/
def lowContrastTrap : TokensArtifact :=
  { canonicalWitness with
    name := "lowContrastTrap"
    contrast := { canonicalWitness.contrast with
      pairs := { label := "a: fg on bg", fg := ⟨200, 200, 200⟩, bg := ⟨246, 246, 245⟩, level := .AAA } ::
        canonicalWitness.contrast.pairs.tail } }

/-- AI-Tag の地を不透明度 0.9 にして、文字色と同系の濃い面にした。 -/
def aiTagLowContrastTrap : TokensArtifact :=
  { canonicalWitness with
    name := "aiTagLowContrastTrap"
    contrast := { canonicalWitness.contrast with
      aiTagComposites := canonicalWitness.contrast.aiTagComposites.map (fun t => { t with tintAlphaE4 := 9000 }) } }

/-- `xs` の下限を 0.2rem にした(上限 0.75rem ÷ 0.2rem = 3.75 > 2.5)。 -/
def fluidRatioTrap : TokensArtifact :=
  { canonicalWitness with
    name := "fluidRatioTrap"
    fluid := { canonicalWitness.fluid with
      spaces := { name := "xs", minRemE4 := 2000, interceptRemE4 := 4200, slopeVwE4 := 3700, maxRemE4 := 7500 } ::
        canonicalWitness.fluid.spaces.tail } }

/-- 和文の見出し大を -0.025em まで詰めた(漢字が潰れる)。 -/
def kanjiCrushTrackingTrap : TokensArtifact :=
  { canonicalWitness with
    name := "kanjiCrushTrackingTrap"
    tracking := { canonicalWitness.tracking with jaDisplayEmE4 := -250 } }

/-- 和文の display と heading を同じ値にした(段階が崩れる)。 -/
def nonMonotoneTrackingTrap : TokensArtifact :=
  { canonicalWitness with
    name := "nonMonotoneTrackingTrap"
    tracking := { canonicalWitness.tracking with jaHeadingEmE4 := -200 } }

/-- 4 つめの角丸を足した。 -/
def fourthRadiusTrap : TokensArtifact :=
  { canonicalWitness with
    name := "fourthRadiusTrap"
    radiusMotion := { canonicalWitness.radiusMotion with radiusCount := 4 } }

/-- `design-system.css` の reduce で 4 段階モーションを 1ms に縮めていない。 -/
def unreducedMotionTrap : TokensArtifact :=
  { canonicalWitness with
    name := "unreducedMotionTrap"
    radiusMotion := { canonicalWitness.radiusMotion with designSystemCssReducedAll1ms := false } }

def slopTransitionAllTrap : TokensArtifact :=
  { canonicalWitness with
    name := "slopTransitionAllTrap"
    slop := { canonicalWitness.slop with transitionAllHits := 2 } }

def uppercaseBrandTrap : TokensArtifact :=
  { canonicalWitness with
    name := "uppercaseBrandTrap"
    slop := { canonicalWitness.slop with uppercaseBrandHits := 1 } }

/-- `:focus-visible` で層に連動しない色の輪を描いた。 -/
def badFocusRingTrap : TokensArtifact :=
  { canonicalWitness with
    name := "badFocusRingTrap"
    slop := { canonicalWitness.slop with invalidFocusVisibleHits := 1 } }

/-- 層 B の `foam-light` を層 A の `foam-light`(`#86AEFF`)と同じ色にした(2 層を取り違える)。 -/
def layerAccentCollisionTrap : TokensArtifact :=
  { canonicalWitness with
    name := "layerAccentCollisionTrap"
    oklab := { canonicalWitness.oklab with
      layerBAccents := canonicalWitness.oklab.layerBAccents.map
        (fun c => if c.1 == "b:foam-light" then ("b:foam-light", ⟨134, 174, 255⟩) else c) } }

/-- 本文インク `contrast-high` を中間の灰(`#8A8A88`)にした(背景面との `|ΔL|` が 0.70 に届かない)。 -/
def lowOklabDeltaLTrap : TokensArtifact :=
  { canonicalWitness with
    name := "lowOklabDeltaLTrap"
    oklab := { canonicalWitness.oklab with inkHigh := ⟨138, 138, 136⟩ } }

/-- 対外文書に空疎なバズワードが 2 件ある。 -/
def buzzwordCopyTrap : TokensArtifact :=
  { canonicalWitness with
    name := "buzzwordCopyTrap"
    slop := { canonicalWitness.slop with buzzwordOrForbiddenCopyHits := 2 } }

end InnerfaceTokensSpec
