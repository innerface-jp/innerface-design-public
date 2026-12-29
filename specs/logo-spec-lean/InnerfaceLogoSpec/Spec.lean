/-!
# innerface ロゴ・ワードマーク制約仕様

承認済み仕様(Must 6 / Must NOT 5 / 任意素材 / 複合述語)を 1 対 1 で写したもの。
依存は Lean 4 の `Init` のみ。
-/

namespace InnerfaceLogoSpec

/-! ## ブランドの核 -/

structure BrandCore where
  coreProposition : String
  jaPublicCopy : String
  deriving Repr

def brandCore : BrandCore where
  coreProposition := "言えば壊してしまい、言わなければ壊れてしまう程の気持ちを緩衝する、あなたのための AI Mediator"
  jaPublicCopy := "特性や言いにくい本音を周囲へ伝える、あなたのための AI サポーター"

/-! ## 候補の記述 -/

/-- 形が何として読まれるか。not2・not4・not6 の 11 種と、それ以外の `distinctSymbolic` だけ。 -/
inductive Reading where
  | distinctSymbolic
  | digitEightOrGourd
  | letterLike_i
  | genericStar
  | overlappingCircles
  | speechBubble
  | genericCloud
  | monogramCircle
  -- v2: Round 1 ブラインドテスト(48 案中 39 案が不合格)で実測した B2B/SaaS の定番 4 型
  | roundedSquareBox
  | rotationalPetal
  | wifiArcs
  | splitBean
  deriving DecidableEq, Repr

inductive Tone where
  | warmTech
  | artisanCafe
  | medicalWelfare
  | coldIndustrial
  | childishPop
  deriving DecidableEq, Repr

inductive WordmarkFamily where
  | geometricSans
  | humanistSans
  | roundedWarmSans
  | modernSerif
  | customHybrid
  deriving DecidableEq, Repr

inductive PaletteStyle where
  | warmTech
  | artisanCafe
  | neutralMono
  deriving DecidableEq, Repr

/-- 任意素材。自由に組み合わせてよく、どれも必須ではない。 -/
inductive Ingredient where
  | bubble
  | soapMembrane
  | cloud
  | flameSway
  | buffer
  | boundary
  | architecturalMinimal
  | organicAlive
  | grainGradient
  | custom (label : String)
  deriving DecidableEq, Repr

/-- v2: 探索トラック。有機モチーフを 0 個・1 個・2 個以上使うかの 3 モード。 -/
inductive ExplorationTrack where
  | conceptualNonMotif
  | singleMotif
  | multiMotifCombo
  deriving DecidableEq, Repr

/-- Track M(モチーフに根ざす)= `singleMotif` か `multiMotifCombo`。 -/
def ExplorationTrack.isMotifGrounded : ExplorationTrack → Bool
  | .conceptualNonMotif => false
  | _ => true

/-- innerface の有機モチーフ(泡・シャボン膜・雲・炎の揺らぎ・生き物っぽい不定形)。 -/
def isOrganicMotif : Ingredient → Bool
  | .bubble | .soapMembrane | .cloud | .flameSway | .organicAlive => true
  | _ => false

/-- 有機モチーフの種類数(同じモチーフの重複は 1 と数える)。 -/
def organicMotifCount (xs : List Ingredient) : Nat :=
  ((xs.filter isOrganicMotif).eraseDups).length

/-- 素材から決まるトラック。0 → 非モチーフ、1 → 単一、2 以上 → 複合。 -/
def inferTrack (xs : List Ingredient) : ExplorationTrack :=
  match organicMotifCount xs with
  | 0 => .conceptualNonMotif
  | 1 => .singleMotif
  | _ => .multiMotifCombo

structure Meaning where
  onePhraseMeaning : String
  directlyGroundedInCore : Bool
  blindTestPassed : Bool
  deriving Repr

structure Wordmark where
  text : String
  family : WordmarkFamily
  harmonizesWithSymbol : Bool
  paletteStyle : PaletteStyle
  deriving Repr

/-- 層 B(エメラルド×ローズ)と層 A(コバルト×サンフラワー)への割り当て。 -/
structure TwoLayerMapping where
  layerB : String
  layerA : String
  deriving Repr

structure LogoCandidate where
  name : String
  meaning : Meaning
  aspectRatioPct : Nat
  minLegiblePx : Nat
  areaDensityPct : Nat
  supportsGrainGradientWithoutMud : Bool
  worksInMonochrome : Bool
  wordmark : Wordmark
  animatableFromMeaning : Bool
  twoLayerMapping : Option TwoLayerMapping
  pixelizable : Bool
  reading : Reading
  tone : Tone
  ingredients : List Ingredient
  track : ExplorationTrack
  deriving Repr

/-- 空白だけの文字列か。`s.trim = ""` と同じ意味を、カーネルで簡約できる形で書いたもの
(Lean 4.36 には `String.trim` がなく、`trimAscii` はカーネル簡約で止まる)。 -/
def isBlank (s : String) : Bool := s.toList.all Char.isWhitespace

/-! ## Must(6) -/

def must1_meaning (c : LogoCandidate) : Prop :=
  isBlank c.meaning.onePhraseMeaning = false ∧ c.meaning.directlyGroundedInCore = true

def must2_squareMass (c : LogoCandidate) : Prop :=
  (78 ≤ c.aspectRatioPct ∧ c.aspectRatioPct ≤ 125) ∧ c.minLegiblePx ≤ 16 ∧
  (22 ≤ c.areaDensityPct ∧ c.areaDensityPct ≤ 78)

def must3_surfaceForGrain (c : LogoCandidate) : Prop :=
  c.supportsGrainGradientWithoutMud = true

def must4_monochrome (c : LogoCandidate) : Prop :=
  c.worksInMonochrome = true

def must5_wordmarkUnity (c : LogoCandidate) : Prop :=
  c.wordmark.text = "innerface" ∧ c.wordmark.harmonizesWithSymbol = true

def must6_systemExpandable (c : LogoCandidate) : Prop :=
  c.animatableFromMeaning = true ∧ c.twoLayerMapping.isSome = true ∧ c.pixelizable = true

/-! ## Must NOT(5) -/

def not1_notElongated (c : LogoCandidate) : Prop :=
  ¬ (c.aspectRatioPct < 78 ∨ c.aspectRatioPct > 125)

def not2_notEightOrLetter (c : LogoCandidate) : Prop :=
  c.reading ≠ .digitEightOrGourd ∧ c.reading ≠ .letterLike_i

def not3_notArtisanCafe (c : LogoCandidate) : Prop :=
  c.tone ≠ .artisanCafe ∧ c.wordmark.paletteStyle ≠ .artisanCafe

def not4_notClicheIcon (c : LogoCandidate) : Prop :=
  c.reading ≠ .genericStar ∧ c.reading ≠ .overlappingCircles ∧ c.reading ≠ .speechBubble ∧
  c.reading ≠ .genericCloud ∧ c.reading ≠ .monogramCircle

def not5_notWrongTone (c : LogoCandidate) : Prop :=
  c.tone ≠ .medicalWelfare ∧ c.tone ≠ .coldIndustrial ∧ c.tone ≠ .childishPop

/-- v2: Round 1 で実測した定番 4 型(角丸スクエア容器・回転花弁・Wi-Fi 円弧・割れ豆)にしない。 -/
def not6_notRound1Cliche (c : LogoCandidate) : Prop :=
  c.reading ≠ .roundedSquareBox ∧ c.reading ≠ .rotationalPetal ∧ c.reading ≠ .wifiArcs ∧
  c.reading ≠ .splitBean

/-! ## v2: トラック整合 -/

/-- 申告したトラックと、実際に持つ有機モチーフの種類数が一致する。 -/
def trackValid (c : LogoCandidate) : Prop :=
  match c.track with
  | .conceptualNonMotif => organicMotifCount c.ingredients = 0
  | .singleMotif => organicMotifCount c.ingredients = 1
  | .multiMotifCombo => organicMotifCount c.ingredients ≥ 2

/-! ## 複合述語 -/

def DesignValid (c : LogoCandidate) : Prop :=
  must1_meaning c ∧ must2_squareMass c ∧ must3_surfaceForGrain c ∧ must4_monochrome c ∧
  must5_wordmarkUnity c ∧ must6_systemExpandable c ∧
  not1_notElongated c ∧ not2_notEightOrLetter c ∧ not3_notArtisanCafe c ∧
  not4_notClicheIcon c ∧ not5_notWrongTone c ∧ not6_notRound1Cliche c ∧ trackValid c

def FinalDeliveryValid (c : LogoCandidate) : Prop :=
  DesignValid c ∧ c.meaning.blindTestPassed = true

section Decidable
variable (c : LogoCandidate)
instance : Decidable (must1_meaning c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (must2_squareMass c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (must3_surfaceForGrain c) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (must4_monochrome c) := inferInstanceAs (Decidable (_ = _))
instance : Decidable (must5_wordmarkUnity c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (must6_systemExpandable c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (not1_notElongated c) := inferInstanceAs (Decidable (¬ _))
instance : Decidable (not2_notEightOrLetter c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (not3_notArtisanCafe c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (not4_notClicheIcon c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (not5_notWrongTone c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (not6_notRound1Cliche c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (trackValid c) := by unfold trackValid; split <;> infer_instance
instance : Decidable (DesignValid c) := inferInstanceAs (Decidable (_ ∧ _))
instance : Decidable (FinalDeliveryValid c) := inferInstanceAs (Decidable (_ ∧ _))
end Decidable

/-! ## 実行用の判定器 -/

def evalDesignValid (c : LogoCandidate) : Bool := decide (DesignValid c)

/-- 公理名と判定結果の組。順序は仕様の番号順。 -/
def designChecks (c : LogoCandidate) : List (String × Bool) :=
  [ ("must1_meaning", decide (must1_meaning c)),
    ("must2_squareMass", decide (must2_squareMass c)),
    ("must3_surfaceForGrain", decide (must3_surfaceForGrain c)),
    ("must4_monochrome", decide (must4_monochrome c)),
    ("must5_wordmarkUnity", decide (must5_wordmarkUnity c)),
    ("must6_systemExpandable", decide (must6_systemExpandable c)),
    ("not1_notElongated", decide (not1_notElongated c)),
    ("not2_notEightOrLetter", decide (not2_notEightOrLetter c)),
    ("not3_notArtisanCafe", decide (not3_notArtisanCafe c)),
    ("not4_notClicheIcon", decide (not4_notClicheIcon c)),
    ("not5_notWrongTone", decide (not5_notWrongTone c)),
    ("not6_notRound1Cliche", decide (not6_notRound1Cliche c)),
    ("trackValid", decide (trackValid c)) ]

/-- 満たさない設計公理(13 項目)の名前。 -/
def failedAxioms (c : LogoCandidate) : List String :=
  ((designChecks c).filter (fun p => !p.2)).map Prod.fst

/-- 納品判定用。`failedAxioms` にブラインドテスト未通過(`blindTest`)を足したもの。 -/
def failedFinalAxioms (c : LogoCandidate) : List String :=
  failedAxioms c ++ (if c.meaning.blindTestPassed then [] else ["blindTest"])

/-! ## 候補の実例 -/

def layerMapping : TwoLayerMapping :=
  { layerB := "emerald×rose", layerA := "cobalt×sunflower" }

/-- 丸みのあるウォームなサンセリフと組む抽象的な証人。 -/
def sansWitness : LogoCandidate where
  name := "sansWitness"
  meaning := { onePhraseMeaning := "壊れそうな気持ちを受け止めて和らげる緩衝の膜",
               directlyGroundedInCore := true, blindTestPassed := true }
  aspectRatioPct := 100
  minLegiblePx := 16
  areaDensityPct := 55
  supportsGrainGradientWithoutMud := true
  worksInMonochrome := true
  wordmark := { text := "innerface", family := .roundedWarmSans,
                harmonizesWithSymbol := true, paletteStyle := .warmTech }
  animatableFromMeaning := true
  twoLayerMapping := some layerMapping
  pixelizable := true
  reading := .distinctSymbolic
  tone := .warmTech
  ingredients := [.buffer, .grainGradient]
  track := .conceptualNonMotif

/-- モダンセリフでも warmTech の色調なら not3 と両立することを示す証人。 -/
def serifWitness : LogoCandidate :=
  { sansWitness with
    name := "serifWitness"
    wordmark := { text := "innerface", family := .modernSerif,
                  harmonizesWithSymbol := true, paletteStyle := .warmTech }
    ingredients := [.soapMembrane, .boundary]
    track := .singleMotif }

/-- 旧 v3 シンボル(470×800)。縦横比 58%・面密度 33%(実測)、「8」・ひょうたんに読まれ、粒状グラデが濁る。 -/
def legacyV3Candidate : LogoCandidate :=
  { sansWitness with
    name := "legacyV3Candidate"
    aspectRatioPct := 58
    areaDensityPct := 33
    reading := .digitEightOrGourd
    supportsGrainGradientWithoutMud := false
    ingredients := [.bubble, .soapMembrane]
    track := .multiMotifCombo }

/-- モダンセリフ+職人カフェ調の罠。 -/
def artisanSerifTrap : LogoCandidate :=
  { sansWitness with
    name := "artisanSerifTrap"
    wordmark := { text := "innerface", family := .modernSerif,
                  harmonizesWithSymbol := true, paletteStyle := .artisanCafe }
    tone := .artisanCafe }

/-- v2: B2B の角丸スクエア容器に斜めの切り欠き。寸法は合格圏(AR 100・D 72)でも not6 で落ちる。 -/
def roundedSquareBoxTrap : LogoCandidate :=
  { sansWitness with
    name := "roundedSquareBoxTrap"
    aspectRatioPct := 100
    areaDensityPct := 72
    reading := .roundedSquareBox }

/-- v2: Track M を名乗るのに有機モチーフを持たない罠。 -/
def emptyMotifTrap : LogoCandidate :=
  { sansWitness with name := "emptyMotifTrap", ingredients := [], track := .singleMotif }

/-! ## v2: ポートフォリオ(24 案の候補群・12 案の最終群) -/

def motifCount (xs : List LogoCandidate) : Nat := xs.countP (·.track.isMotifGrounded)
def multiMotifCount (xs : List LogoCandidate) : Nat := xs.countP (·.track == .multiMotifCombo)
def nonMotifCount (xs : List LogoCandidate) : Nat := xs.countP (·.track == .conceptualNonMotif)
def serifCount (xs : List LogoCandidate) : Nat := xs.countP (·.wordmark.family == .modernSerif)

/-- サンセリフ 3 種。`customHybrid` はセリフにもサンセリフにも数えない。 -/
def isSans : WordmarkFamily → Bool
  | .geometricSans | .humanistSans | .roundedWarmSans => true
  | _ => false

def sansCount (xs : List LogoCandidate) : Nat := xs.countP (isSans ·.wordmark.family)

/-- 全案が `DesignValid`、Track M が 6 割以上(うち複合 1 案以上)、非モチーフが 2 割以上かつ 1 案以上、
セリフとサンセリフのワードマークが各 1 案以上。 -/
def PortfolioValid (xs : List LogoCandidate) : Prop :=
  (∀ c ∈ xs, DesignValid c) ∧ xs.length > 0 ∧
  motifCount xs * 100 ≥ xs.length * 60 ∧ multiMotifCount xs ≥ 1 ∧
  nonMotifCount xs * 100 ≥ xs.length * 20 ∧ nonMotifCount xs ≥ 1 ∧
  serifCount xs ≥ 1 ∧ sansCount xs ≥ 1

instance (xs : List LogoCandidate) : Decidable (PortfolioValid xs) :=
  inferInstanceAs (Decidable (_ ∧ _))

/-- 3 案が Track M(単一 2・複合 1)、2 案が Track X。セリフとサンセリフを混ぜる。 -/
def portfolioWitness : List LogoCandidate :=
  [ serifWitness,
    { sansWitness with name := "bubbleSingle", ingredients := [.bubble], track := .singleMotif },
    { sansWitness with name := "flameCloudCombo", ingredients := [.flameSway, .cloud, .buffer],
                       track := .multiMotifCombo },
    sansWitness,
    { serifWitness with name := "serifConceptual", ingredients := [.boundary, .architecturalMinimal],
                        track := .conceptualNonMotif } ]

end InnerfaceLogoSpec
