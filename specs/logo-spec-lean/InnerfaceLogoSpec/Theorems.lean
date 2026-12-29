import InnerfaceLogoSpec.Spec

namespace InnerfaceLogoSpec

/-- 1. 丸みのあるサンセリフで納品要件を満たす候補が存在する(仕様は無矛盾)。 -/
theorem spec_consistent_sans :
    ∃ c, c.wordmark.family = .roundedWarmSans ∧ FinalDeliveryValid c :=
  ⟨sansWitness, rfl, by decide +kernel⟩

/-- 2. モダンセリフでも、warmTech の色調なら not3 を含む全要件と両立する。 -/
theorem spec_consistent_serif :
    ∃ c, c.wordmark.family = .modernSerif ∧ FinalDeliveryValid c :=
  ⟨serifWitness, rfl, by decide +kernel⟩

/-- 3. Must 2(ほぼ 1:1)を満たせば Must NOT 1(細長くしない)も満たす。 -/
theorem must2_implies_not1 (c : LogoCandidate) :
    must2_squareMass c → not1_notElongated c := by
  intro ⟨⟨hlo, hhi⟩, _, _⟩ h
  omega

/-- 4. Must NOT 2・4・6 を満たせば、読みは `distinctSymbolic` しか残らない(v2 で not6 を追加)。 -/
theorem mustNot_forces_distinctSymbolic (c : LogoCandidate) :
    not2_notEightOrLetter c → not4_notClicheIcon c → not6_notRound1Cliche c →
    c.reading = .distinctSymbolic := by
  intro ⟨_, _⟩ ⟨_, _, _, _, _⟩ ⟨_, _, _, _⟩
  cases h : c.reading <;> simp_all

/-- 5. 旧 v3 シンボルは設計要件を満たさない。 -/
theorem legacy_v3_rejected : ¬ DesignValid legacyV3Candidate := by decide +kernel

/-- 6. モダンセリフ+職人カフェ調の罠は設計要件を満たさない。 -/
theorem artisan_serif_trap_rejected : ¬ DesignValid artisanSerifTrap := by decide +kernel

/-- 7. 任意素材を 1 つも使わなくても設計要件を満たせる(特定のモチーフは必須でない)。 -/
theorem ingredients_are_optional : ∃ c, c.ingredients = [] ∧ DesignValid c :=
  ⟨{ sansWitness with ingredients := [] }, rfl, by decide +kernel⟩

/-- 8. 実行用判定器は `DesignValid` と一致する(健全かつ完全)。 -/
theorem evalDesignValid_iff (c : LogoCandidate) : evalDesignValid c = true ↔ DesignValid c :=
  decide_eq_true_iff

/-- 9. 失敗リストが空であることと `DesignValid` は同値。 -/
theorem failedAxioms_empty_iff (c : LogoCandidate) : failedAxioms c = [] ↔ DesignValid c := by
  simp [failedAxioms, designChecks, DesignValid, List.filter_eq_nil_iff]

/-- 9'. ブラインドテストを含めた失敗リストが空であることと `FinalDeliveryValid` は同値。 -/
theorem failedFinalAxioms_empty_iff (c : LogoCandidate) :
    failedFinalAxioms c = [] ↔ FinalDeliveryValid c := by
  simp only [failedFinalAxioms, List.append_eq_nil_iff, failedAxioms_empty_iff, FinalDeliveryValid]
  cases c.meaning.blindTestPassed <;> simp

/-! ## v2 -/

/-- 11. B2B の角丸スクエア容器(AR 100・D 72)は設計要件を満たさない。 -/
theorem rounded_square_box_rejected : ¬ DesignValid roundedSquareBoxTrap := by decide +kernel

/-- 12. Track M(単一・複合)を名乗るなら、素材が空では設計要件を満たさない。 -/
theorem motif_track_requires_organic_ingredient (c : LogoCandidate) :
    c.track.isMotifGrounded = true → c.ingredients = [] → ¬ DesignValid c := by
  intro hm he hv
  have ht := hv.2.2.2.2.2.2.2.2.2.2.2.2
  simp only [trackValid, he] at ht
  cases h : c.track <;> simp_all [ExplorationTrack.isMotifGrounded, organicMotifCount]

/-- 13. Track X(非モチーフ)なら、素材が空でも設計要件を満たせる。 -/
theorem non_motif_track_allows_empty_ingredients :
    ∃ c, c.track = .conceptualNonMotif ∧ c.ingredients = [] ∧ DesignValid c :=
  ⟨{ sansWitness with ingredients := [] }, rfl, rfl, by decide +kernel⟩

/-- 14. 3 案 Track M(単一 2・複合 1)+ 2 案 Track X、セリフとサンセリフ混在の 5 案は `PortfolioValid`。 -/
theorem portfolio_balanced_witness : PortfolioValid portfolioWitness := by decide +kernel

/-- 15. トラック整合は「申告トラック = 素材から決まるトラック」と同値(0 / 1 / 2 以上の 3 モードを区別する)。 -/
theorem trackValid_iff_inferTrack (c : LogoCandidate) :
    trackValid c ↔ c.track = inferTrack c.ingredients := by
  unfold trackValid inferTrack
  generalize organicMotifCount c.ingredients = n
  cases c.track <;> rcases n with _ | _ | n <;> simp

end InnerfaceLogoSpec
