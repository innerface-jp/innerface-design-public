import InnerfaceLogoSpec
import Lean.Data.Json

open Lean InnerfaceLogoSpec

deriving instance FromJson, ToJson for Reading, Tone, WordmarkFamily, PaletteStyle, Ingredient,
  ExplorationTrack, Meaning, Wordmark, TwoLayerMapping, LogoCandidate

/-- `track` のない v1 の JSON は、素材の有機モチーフ数からトラックを補う(定理 15 によりこれで `trackValid` は常に満たされる)。 -/
def parseCandidate (j : Json) : Except String LogoCandidate := do
  let j ← match j.getObjVal? "track" with
    | .ok _ => pure j
    | .error _ => do
      let ings ← j.getObjValAs? (List Ingredient) "ingredients"
      pure (j.setObjVal! "track" (toJson (inferTrack ings)))
  fromJson? j

def report (c : LogoCandidate) : Json :=
  Json.mkObj [
    ("name", toJson c.name),
    ("designValid", toJson (evalDesignValid c)),
    ("finalDeliveryValid", toJson (decide (FinalDeliveryValid c))),
    ("failedAxioms", toJson (failedFinalAxioms c))]

def summary (c : LogoCandidate) : String :=
  let f := failedFinalAxioms c
  if f.isEmpty then s!"[ACCEPTED] {c.name}: 全 13 公理+ブラインドテストを満たす"
  else s!"[REJECTED] {c.name}: {", ".intercalate f}"

/-- 候補を判定し、標準出力に JSON 1 行、標準エラーに要約を出す。合格なら true。 -/
def check (c : LogoCandidate) : IO Bool := do
  IO.println (report c).compress
  IO.eprintln (summary c)
  return (failedFinalAxioms c).isEmpty

/-- ポートフォリオを判定し、標準出力に JSON 1 行、標準エラーに要約を出す。合格なら true。 -/
def checkPortfolio (xs : List LogoCandidate) : IO Bool := do
  let valid := decide (PortfolioValid xs)
  let invalid := xs.filter (fun c => !evalDesignValid c)
  IO.println (Json.mkObj [
    ("count", toJson xs.length),
    ("motifCount", toJson (motifCount xs)),
    ("multiMotifCount", toJson (multiMotifCount xs)),
    ("nonMotifCount", toJson (nonMotifCount xs)),
    ("serifCount", toJson (serifCount xs)),
    ("sansCount", toJson (sansCount xs)),
    ("portfolioValid", toJson valid),
    ("invalidCandidates", Json.arr (invalid.map fun c =>
      Json.mkObj [("name", toJson c.name), ("failedAxioms", toJson (failedAxioms c))]).toArray)]).compress
  IO.eprintln s!"[{if valid then "PORTFOLIO OK" else "PORTFOLIO NG"}] {xs.length} 案: Track M {motifCount xs}(複合 {multiMotifCount xs})・Track X {nonMotifCount xs}・セリフ {serifCount xs}・サンセリフ {sansCount xs}・不合格案 {invalid.length}"
  return valid

def demo : IO Bool := do
  let cases : List (LogoCandidate × Bool × List String) := [
    (sansWitness, true, []),
    (serifWitness, true, []),
    (legacyV3Candidate, false,
      ["must2_squareMass", "must3_surfaceForGrain", "not1_notElongated", "not2_notEightOrLetter"]),
    (artisanSerifTrap, false, ["not3_notArtisanCafe"]),
    (roundedSquareBoxTrap, false, ["not6_notRound1Cliche"]),
    (emptyMotifTrap, false, ["trackValid"])]
  let mut ok := true
  for (c, expectValid, expectFailed) in cases do
    let valid ← check c
    let pass := valid == expectValid && failedFinalAxioms c == expectFailed
    unless pass do
      IO.eprintln s!"  ASSERTION FAILED: {c.name} expected {expectFailed}"
    ok := ok && pass
  for (xs, expectValid) in [(portfolioWitness, true), ([sansWitness], false)] do
    let pass := (← checkPortfolio xs) == expectValid
    unless pass do IO.eprintln s!"  ASSERTION FAILED: portfolio expected {expectValid}"
    ok := ok && pass
  IO.eprintln (if ok then "demo: all assertions passed" else "demo: FAILED")
  return ok

def usage : String :=
  "usage: check-logo --demo | check-logo --json <candidate.json> | check-logo --portfolio <candidates.json>"

def main (args : List String) : IO UInt32 := do
  match args with
  | ["--demo"] => return if ← demo then 0 else 1
  | ["--json", path] =>
    match Json.parse (← IO.FS.readFile path) >>= parseCandidate with
    | .error e => IO.eprintln s!"invalid candidate JSON: {e}"; return 2
    | .ok c => return if ← check c then 0 else 1
  | ["--portfolio", path] =>
    match Json.parse (← IO.FS.readFile path) >>= (·.getArr?) >>= (·.toList.mapM parseCandidate) with
    | .error e => IO.eprintln s!"invalid portfolio JSON: {e}"; return 2
    | .ok xs => return if ← checkPortfolio xs then 0 else 1
  | _ => IO.eprintln usage; return 2
