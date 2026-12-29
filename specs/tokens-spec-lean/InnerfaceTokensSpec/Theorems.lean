import InnerfaceTokensSpec.Spec

namespace InnerfaceTokensSpec

/-- 1. innerface v2.0 の実値は全 36 公理を満たす(仕様は無矛盾)。 -/
theorem spec_consistent : ∃ a : TokensArtifact, TokensSystemValid a :=
  ⟨canonicalWitness, by decide +kernel⟩

/-- 2. 文字色 × 地色の組が 1 つでも基準に届かなければ不合格。 -/
theorem low_contrast_pair_rejected (a : TokensArtifact)
    (h : ∃ p ∈ a.contrast.pairs, meetsContrast p.fg p.bg p.level = false) : ¬ TokensSystemValid a := by
  intro ⟨⟨_, hall, _⟩, _⟩
  obtain ⟨p, hp, hf⟩ := h
  have := List.all_eq_true.mp hall p hp
  simp_all

/-- 3. AI-Tag の半透明の地を下地に重ねた面で 4.5:1 に届かなければ不合格。 -/
theorem low_contrast_aitag_rejected (a : TokensArtifact)
    (h : ∃ t ∈ a.contrast.aiTagComposites,
      meetsContrast t.fg (alphaComposite t.tintRgb t.tintAlphaE4 t.underBg) .AA = false) :
    ¬ TokensSystemValid a := by
  intro ⟨⟨_, _, _, hall, _⟩, _⟩
  obtain ⟨t, ht, hf⟩ := h
  have := List.all_eq_true.mp hall t ht
  simp_all

/-- 4. 合格なら、Fluid の全 clamp は上限 ÷ 下限 ≤ 2.5(200% 拡大で下限の 2 倍が上限の 1.25 倍以内)。 -/
theorem fluid_wcag_zoom200_bound (a : TokensArtifact) (hv : TokensSystemValid a) :
    ∀ f ∈ a.fluid.spaces ++ a.fluid.texts,
      2 * f.maxRemE4 ≤ 5 * f.minRemE4 ∧ 4 * f.maxRemE4 ≤ 5 * (2 * f.minRemE4) := by
  obtain ⟨_, ⟨_, _, _, hz, _⟩, _⟩ := hv
  intro f hf
  have := List.all_eq_true.mp hz f hf
  simp only [decide_eq_true_eq] at this
  omega

/-- 5. 上限 ÷ 下限 > 2.5 の clamp が 1 つでもあれば不合格。 -/
theorem fluid_excess_ratio_rejected (a : TokensArtifact)
    (h : ∃ f ∈ a.fluid.spaces ++ a.fluid.texts, 2 * f.maxRemE4 > 5 * f.minRemE4) :
    ¬ TokensSystemValid a := by
  intro hv
  obtain ⟨f, hf, hgt⟩ := h
  have := (fluid_wcag_zoom200_bound a hv f hf).1
  omega

/-- 6. 合格なら、和文トラッキングは -0.02em 以上で display < heading < 0 = body < caption、欧文 display は和文以下。 -/
theorem tracking_signed_hierarchy (a : TokensArtifact) (hv : TokensSystemValid a) :
    a.tracking.enDisplayEmE4 ≤ a.tracking.jaDisplayEmE4 ∧ -200 ≤ a.tracking.jaDisplayEmE4 ∧
      a.tracking.jaDisplayEmE4 < a.tracking.jaHeadingEmE4 ∧ a.tracking.jaHeadingEmE4 < 0 ∧
      a.tracking.jaBodyEmE4 = 0 ∧ 0 < a.tracking.jaCaptionEmE4 := by
  obtain ⟨_, _, ⟨⟨h1, h2, _⟩, _, hk, ⟨hb, _, hc, _⟩, ⟨he, _⟩, _⟩, _⟩ := hv
  simp only [tracking_jaKanjiFloor] at hk
  refine ⟨he, hk, h1, ?_, hb, hc⟩
  omega

/-- 7. 和文 display を -0.02em より詰めると不合格。 -/
theorem tracking_overtight_kanji_rejected (a : TokensArtifact) (h : a.tracking.jaDisplayEmE4 < -200) :
    ¬ TokensSystemValid a := by
  intro hv
  have := (tracking_signed_hierarchy a hv).2.1
  omega

/-- 8. 和文 display が heading 以上、または欧文 display が和文より緩ければ不合格。 -/
theorem tracking_non_monotone_rejected (a : TokensArtifact)
    (h : a.tracking.jaDisplayEmE4 ≥ a.tracking.jaHeadingEmE4 ∨
      a.tracking.enDisplayEmE4 > a.tracking.jaDisplayEmE4) :
    ¬ TokensSystemValid a := by
  intro hv
  have := tracking_signed_hierarchy a hv
  omega

/-- 9. 合格なら、4 段階モーションは 0 < short < moderate < long < very-long。 -/
theorem motion_strictly_increasing (a : TokensArtifact) (hv : TokensSystemValid a) :
    0 < a.radiusMotion.shortMs ∧ a.radiusMotion.shortMs < a.radiusMotion.moderateMs ∧
      a.radiusMotion.moderateMs < a.radiusMotion.longMs ∧ a.radiusMotion.longMs < a.radiusMotion.veryLongMs := by
  obtain ⟨_, _, _, ⟨_, ⟨h1, h2, h3, h4⟩, _⟩, _⟩ := hv
  omega

/-- 10. 角丸が 3 値でない、reduce で 1ms にならない、禁止表現が 1 件でもある、のいずれかなら不合格。 -/
theorem slop_or_radius_or_reduce_rejected (a : TokensArtifact)
    (h : a.radiusMotion.radiusCount ≠ 3 ∨ !a.radiusMotion.tokensCssReducedAll1ms ∨
      !a.radiusMotion.designSystemCssReducedAll1ms ∨ a.slop.transitionAllHits > 0 ∨
      a.slop.omittedTransitionPropHits > 0 ∨ a.slop.borderLeftStripHits > 0 ∨
      a.slop.nonStandardRadiusHits > 0 ∨ a.slop.uppercaseBrandHits > 0 ∨
      a.slop.invalidFocusVisibleHits > 0) :
    ¬ TokensSystemValid a := by
  intro ⟨_, _, _, ⟨⟨hr, _⟩, _, _, ⟨ht, hd⟩, _⟩, ⟨_, h1, h2, h3, h4, h5, h6, _⟩, _⟩
  simp only [slop_noTransitionAll, slop_noOmittedTransitionProp, slop_noBorderLeftStrip,
    slop_noNonStandardRadius, slop_noUppercaseBrand, slop_focusVisibleUsesToken] at h1 h2 h3 h4 h5 h6
  rw [ht, hd] at h
  simp at h
  omega

/-- 11. 実行用判定器は `TokensSystemValid` と一致する(健全かつ完全)。 -/
theorem evalTokensValid_iff (a : TokensArtifact) : evalTokensValid a = true ↔ TokensSystemValid a :=
  decide_eq_true_iff

/-- 12. 失敗リストが空であることと `TokensSystemValid` は同値。 -/
theorem failedTokensAxioms_empty_iff (a : TokensArtifact) :
    failedTokensAxioms a = [] ↔ TokensSystemValid a := by
  simp [failedTokensAxioms, tokensChecks, TokensSystemValid, contrastValid, fluidValid, trackingValid,
    radiusAndMotionValid, antiSlopValid, oklabValid, List.filter_eq_nil_iff, and_assoc]

/-- 13. 黒と白は整数版でもちょうど OKLab の端点になる。 -/
theorem oklab_black_and_white_anchors :
    toOklabE6 ⟨0, 0, 0⟩ = ⟨0, 0, 0⟩ ∧ toOklabE6 ⟨255, 255, 255⟩ = ⟨1000000, 0, 0⟩ := by
  decide +kernel

/-- 補題: 差の絶対値は引く順によらない(定理 14 で使う)。 -/
theorem natAbs_sub_comm' (x y : Int) : (x - y).natAbs = (y - x).natAbs := by
  omega

/-- 14. OKLab 距離の 2 乗は対称で、同じ色どうしは 0。 -/
theorem oklabDistSqE12_symm_and_self (c1 c2 : Rgb) :
    oklabDistSqE12 c1 c2 = oklabDistSqE12 c2 c1 ∧ oklabDistSqE12 c1 c1 = 0 := by
  constructor
  · simp only [oklabDistSqE12]
    rw [natAbs_sub_comm' (toOklabE6 c1).L, natAbs_sub_comm' (toOklabE6 c1).a, natAbs_sub_comm' (toOklabE6 c1).b]
  · simp [oklabDistSqE12]

/-- 15. 層 B と層 A のアクセントに距離 0.15 未満の組が 1 つでもあれば不合格。 -/
theorem cross_layer_oklab_collision_rejected (a : TokensArtifact)
    (h : ∃ b ∈ a.oklab.layerBAccents, ∃ c ∈ a.oklab.layerAAccents, meetsOklabDist b.2 c.2 150000 = false) :
    ¬ TokensSystemValid a := by
  intro ⟨_, _, _, _, _, _, _, hall, _⟩
  obtain ⟨b, hb, c, hc, hf⟩ := h
  have := List.all_eq_true.mp (List.all_eq_true.mp hall b hb) c hc
  simp_all

/-- 16. 層 B と層 A の主色の距離が 0.20 未満なら不合格。 -/
theorem primary_oklab_too_close_rejected (a : TokensArtifact)
    (h : meetsOklabDist a.oklab.layerBPrimary a.oklab.layerAPrimary 200000 = false) :
    ¬ TokensSystemValid a := by
  intro ⟨_, _, _, _, _, _, hp, _⟩
  simp_all [oklab_primaryCrossLayerSeparation]

/-- 17. 背景面と本文インクの明度差が基準(`contrast-high` 0.70・`contrast-medium` 0.50)未満なら不合格。 -/
theorem insufficient_oklab_deltaL_rejected (a : TokensArtifact)
    (h : meetsOklabDeltaL a.oklab.bgBase a.oklab.inkHigh 700000 = false ∨
      meetsOklabDeltaL a.oklab.bgSurface a.oklab.inkHigh 700000 = false ∨
      meetsOklabDeltaL a.oklab.bgBase a.oklab.inkMedium 500000 = false ∨
      meetsOklabDeltaL a.oklab.bgSurface a.oklab.inkMedium 500000 = false) :
    ¬ TokensSystemValid a := by
  intro ⟨_, _, _, _, _, _, _, _, _, h1, h2, h3, h4⟩
  rcases h with h | h | h | h <;> simp_all

/-- 18. 空疎なバズワード・誇張コピーが 1 件でもあれば不合格。 -/
theorem buzzword_or_forbidden_copy_rejected (a : TokensArtifact) (h : a.slop.buzzwordOrForbiddenCopyHits > 0) :
    ¬ TokensSystemValid a := by
  intro ⟨_, _, _, _, ⟨_, _, _, _, _, _, _, _, _, ⟨hb, _⟩⟩, _⟩
  omega

end InnerfaceTokensSpec
