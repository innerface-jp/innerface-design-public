import InnerfaceTokensSpec
import Lean.Data.Json

/-!
# check-tokens

`--demo`・`--json <artifact.json>`・`--repo <dir> [--out <artifact.json>]` の 3 通り。
`--repo` はリポジトリのファイルを Lean の `IO` だけで読み(Python・Node は呼ばない)、
`TokensArtifact` を組み立てて仕様で判定する。違反の箇所は `ファイル:行: 内容` で標準エラーに出す。
正規表現は使えないので、旧 `tests/tokens.test.mjs` の正規表現を文字単位の照合へ写した。
-/

open Lean InnerfaceTokensSpec System

deriving instance FromJson, ToJson for Rgb, ContrastLevel, ContrastPair, AiTagComposite, ContrastSet,
  FluidClamp, FluidSet, TrackingScale, RadiusMotion, SlopScan, OklabSet, TokensArtifact

/-! ## 文字列の照合 -/

abbrev Chars := Array Char

def chars (s : String) : Chars := s.toList.toArray
def str (s : Chars) (a b : Nat) : String := String.ofList (s.extract a b).toList

def isWord (c : Char) : Bool := c.isAlphanum || c == '_'
def isLower (c : Char) : Bool := 'a' ≤ c && c ≤ 'z'
def isQuote (c : Char) : Bool := c == '"' || c == '\'' || c == '`'
/-- JS の `\s` と同じ空白。 -/
def isSpace (c : Char) : Bool :=
  c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\x0b' || c == '\x0c' || c.val == 0xa0 ||
  c.val == 0x1680 || (0x2000 ≤ c.val && c.val ≤ 0x200a) || c.val == 0x2028 || c.val == 0x2029 ||
  c.val == 0x202f || c.val == 0x205f || c.val == 0x3000 || c.val == 0xfeff

def trimS (v : String) : String :=
  String.ofList ((v.toList.dropWhile isSpace).reverse.dropWhile isSpace).reverse
def dropS (v : String) (n : Nat) : String := String.ofList (v.toList.drop n)
def stripSuffix (v suf : String) : Option String :=
  if v.endsWith suf then some (String.ofList (v.toList.take (v.length - suf.length))) else none

def test (s : Chars) (i : Nat) (p : Char → Bool) : Bool := (s[i]?.map p).getD false

/-- `i` から `t` が続けば、その直後の位置。 -/
def litAt (s : Chars) (i : Nat) (t : String) (ci : Bool := false) : Option Nat := Id.run do
  let mut k := i
  for c in t do
    match s[k]? with
    | some d => if (if ci then d.toLower == c.toLower else d == c) then k := k + 1 else return none
    | none => return none
  return some k

def skipWhile (s : Chars) (i : Nat) (p : Char → Bool) : Nat := Id.run do
  let mut k := i
  while test s k p do k := k + 1
  return k

def findChar (s : Chars) (c : Char) (start : Nat) : Option Nat :=
  let k := skipWhile s start (· != c)
  if k < s.size then some k else none

def findStr (s : Chars) (t : String) (start : Nat := 0) : Option Nat := Id.run do
  for i in [start:s.size] do
    if (litAt s i t).isSome then return some i
  return none

/-- ASCII の `pat` を大文字小文字を区別せずに含むか。UTF-8 のバイト列で探す(多バイト文字のバイトは
ASCII と一致しないので結果は文字単位と同じ)。`String.toLower` は 2 MB で約 2 秒かかるため使わない。 -/
def hasAsciiCI (s pat : String) : Bool := Id.run do
  let b := s.toUTF8
  let p := pat.toLower.toUTF8
  if p.size == 0 then return true
  if b.size < p.size then return false
  let low (x : UInt8) : UInt8 := if 65 ≤ x && x ≤ 90 then x + 32 else x
  let f := p[0]!
  for i in [0:b.size + 1 - p.size] do
    -- 先頭バイトが合う位置だけ残りを比べる
    if low b[i]! == f then
      let mut ok := true
      for j in [1:p.size] do
        if low b[i + j]! != p[j]! then
          ok := false
          break
      if ok then return true
  return false

/-- 部分文字列の有無。組み込みの探索を使い、`Chars` へ展開しない(2 MB 超のファイルでも速い)。 -/
def has (s : String) (t : String) : Bool := s.contains t

/-- `parts` がこの順に(重ならずに)現れる。 -/
def inOrder (s : String) (parts : List String) : Bool := Id.run do
  let cs := chars s
  let mut k := 0
  for p in parts do
    match findStr cs p k with
    | some i => k := i + p.length
    | none => return false
  return true

def lineOf (s : Chars) (i : Nat) : Nat := ((s.extract 0 i).toList.filter (· == '\n')).length + 1

/-- 小さな照合式。`opt`・`alt` は後戻りする。 -/
inductive Pat where
  | lit (t : String)
  | ilit (t : String)
  | ws
  | ws1
  | oneOf (cs : String)
  | opt (ps : List Pat)
  | alt (alts : List (List Pat))
  | noWordNext

partial def matchPats (s : Chars) (i : Nat) : List Pat → Option Nat
  | [] => some i
  | .lit t :: ps => (litAt s i t).bind (matchPats s · ps)
  | .ilit t :: ps => (litAt s i t true).bind (matchPats s · ps)
  | .ws :: ps => matchPats s (skipWhile s i isSpace) ps
  | .ws1 :: ps => let j := skipWhile s i isSpace; if j > i then matchPats s j ps else none
  | .oneOf cs :: ps => if test s i (fun c => cs.contains c) then matchPats s (i + 1) ps else none
  | .opt q :: ps => ((matchPats s i q).bind (matchPats s · ps)).orElse (fun _ => matchPats s i ps)
  | .alt qs :: ps => qs.findSome? (fun q => (matchPats s i q).bind (matchPats s · ps))
  | .noWordNext :: ps => if test s i isWord then none else matchPats s i ps

/-- 正規表現の `g` と同じく、重ならない一致を前から集める。`m i` は一致の終わりと取り出した値。 -/
def scanAll (s : Chars) (m : Nat → Option (Nat × α)) : List (Nat × α) := Id.run do
  let mut out : Array (Nat × α) := #[]
  let mut i := 0
  while i < s.size do
    match m i with
    | some (j, x) => out := out.push (i, x); i := if j > i then j else i + 1
    | none => i := i + 1
  return out.toList

def prevOk (s : Chars) (i : Nat) (p : Char → Bool) : Bool := i == 0 || test s (i - 1) p

/-- 照合式の一致位置。`notAfter` は直前の文字に課す否定先読み(`\b` や `(?<![-\w])`)。 -/
def findPat (s : Chars) (ps : List Pat) (notAfter : Char → Bool := fun _ => false) : List (Nat × String) :=
  scanAll s fun i =>
    if prevOk s i (fun c => !notAfter c) then (matchPats s i ps).map (fun j => (j, str s i j)) else none

def hit (path : String) (s : Chars) (i : Nat) (msg : String) : String := s!"{path}:{lineOf s i}: {msg}"

/-! ## 反スロップの走査規則(1 ファイル分) -/

def digits29 : Pat := .oneOf "23456789"

/-- `/transition(-property)?\s*:\s*all\b/i` と `/\btransition-all\b/`。 -/
def transitionAllHits (s : Chars) : List (Nat × String) :=
  findPat s [.ilit "transition", .opt [.ilit "-property"], .ws, .lit ":", .ws, .ilit "all", .noWordNext] ++
  (findPat s [.lit "transition-all", .noWordNext] isWord).map (fun (i, _) => (i, "transition-all クラス"))

/-- `/border-left(-width)?\s*:\s*[2-9]px/i`・`/\bborder-l-(?:[2-9]|\[[2-9]px\])/`・`/borderLeft(Width)?\s*:/`。 -/
def borderLeftHits (s : Chars) : List (Nat × String) :=
  findPat s [.ilit "border-left", .opt [.ilit "-width"], .ws, .lit ":", .ws, digits29, .ilit "px"] ++
  findPat s [.lit "border-l-", .alt [[digits29], [.lit "[", digits29, .lit "px]"]]] isWord ++
  findPat s [.lit "borderLeft", .opt [.lit "Width"], .ws, .lit ":"]

/-- `transition:` の値。CSS は `;`・`}` まで、TSX は引用符の中。直前が `-` や語の文字なら数えない。 -/
def transitionValues (s : Chars) (tsx : Bool) : List (Nat × String) :=
  scanAll s fun i => do
    guard (prevOk s i (fun c => !(isWord c || c == '-')))
    let j ← matchPats s i [.lit "transition", .ws, .lit ":", .ws]
    if tsx then
      guard (test s j isQuote)
      let e := skipWhile s (j + 1) (fun c => !isQuote c)
      guard (e > j + 1)
      pure (e, str s (j + 1) e)
    else
      let e := skipWhile s j (fun c => c != ';' && c != '}')
      guard (e > j)
      pure (e, str s j e)

/-- `(…)` の中のカンマを空白にする(`cubic-bezier(…)` の中で切らない)。 -/
def maskParenCommas (v : String) : String := Id.run do
  let cs := chars v
  let mut out : Array Char := #[]
  let mut i := 0
  while i < cs.size do
    let c := cs[i]!
    match (if c == '(' then findChar cs ')' (i + 1) else none) with
    | some k => out := out ++ (cs.extract i (k + 1)).map (fun d => if d == ',' then ' ' else d); i := k + 1
    | none => out := out.push c; i := i + 1
  return String.ofList out.toList

/-- 値の先頭が時間・イージング・CSS 全体キーワードなら、プロパティを省いている(省くと all になる)。 -/
def startsLikeValue (v : String) : Bool :=
  (v.toList.head?.map Char.isDigit).getD false ||
  [".", "var(", "ease", "linear", "step", "cubic-bezier", "inherit", "initial", "unset", "revert"].any (fun p => v.startsWith p)

def omittedTransitionHits (s : Chars) (tsx : Bool) : List (Nat × String) :=
  (transitionValues s tsx).flatMap fun (i, d) =>
    ((maskParenCommas d).splitOn ",").map trimS
      |>.filter (fun v => v != "" && v != "none" && startsLikeValue v)
      |>.map (fun v => (i, s!"transition: {v}"))

/-- `[a-z-]*radius-[a-z]+`(`--if-` の後ろ)。 -/
def isIfRadiusName (run : String) : Bool :=
  let parts := run.splitOn "-"
  let last := parts.getLast?.getD ""
  run.toList.all (fun c => isLower c || c == '-') && last != "" &&
    ("-".intercalate parts.dropLast).endsWith "radius"

def radiusTokenOk (p : String) : Bool :=
  ["0", "0px", "8px", "999px"].contains p ||
  (p.startsWith "var(--if-" && p.endsWith ")" && isIfRadiusName (String.ofList ((p.toList.drop 9).dropLast)))

/-- 角丸の値: `border(-x)*-radius:`・`borderRadius:`・`round <値>`。 -/
def radiusValues (s : Chars) : List (Nat × String) :=
  let cssDecl := scanAll s fun i => do
    let j ← litAt s i "border"
    let e := skipWhile s j (fun c => isLower c || c == '-')
    let pre ← stripSuffix (str s j e) "-radius"
    guard (pre == "" || (pre.startsWith "-" && !pre.endsWith "-" && !has pre "--"))
    let k ← matchPats s e [.ws, .lit ":", .ws]
    let f := skipWhile s k (fun c => c != ';' && c != '}' && c != '\n')
    guard (f > k)
    pure (f, str s k f)
  let jsxProp := scanAll s fun i => do
    let j ← matchPats s i [.lit "borderRadius", .ws, .lit ":", .ws]
    let stop := fun c => c == ',' || isQuote c || c == '}' || c == '\n'
    let j' := if test s j isQuote then j + 1 else j
    let e := skipWhile s j' (fun c => !stop c)
    guard (e > j')
    pure (e, str s j' e)
  let clipRound := scanAll s fun i => do
    guard (prevOk s i (fun c => !isWord c))
    let j ← matchPats s i [.lit "round", .ws1]
    let plain : Option (Nat × String) :=
      let e := skipWhile s j (fun c => !(c == ')' || isSpace c || isQuote c))
      if e > j then some (e, str s j e) else none
    match litAt s j "var(" with
    | some k => match findChar s ')' k with
      | some c => pure (c + 1, str s j (c + 1))
      | none => plain
    | none => plain
  cssDecl ++ jsxProp ++ clipRound

/-- `v.trim().split(/\s+/)`(空なら `[""]`)。 -/
def splitWs (v : String) : List String :=
  let t := trimS v
  if t == "" then [""]
  else ((String.ofList (t.toList.map (fun c => if isSpace c then ' ' else c))).splitOn " ").filter (· != "")

def radiusHits (s : Chars) : List (Nat × String) :=
  let bad := (radiusValues s).filter fun (_, v) => !(splitWs v).all radiusTokenOk
  let tailwind := scanAll s fun i => do
    guard (prevOk s i (fun c => !isWord c))
    let j ← litAt s i "rounded"
    let e := skipWhile s j (fun c => !(isSpace c || isQuote c))
    guard (test s j (· == '-') && e ≥ j + 2)
    pure (e, str s i e)
  bad ++ tailwind.filter (fun (_, t) => !["rounded-none", "rounded-control", "rounded-pill"].contains t)

/-- `tokens.css` の `--if-*radius-*:` の定義値。 -/
def radiusDefinitionHits (s : Chars) : List (Nat × String) :=
  (scanAll s fun i => do
    let j ← litAt s i "--if-"
    let e := skipWhile s j (fun c => isLower c || c == '-')
    guard (isIfRadiusName (str s j e))
    let k ← matchPats s e [.ws, .lit ":", .ws]
    let f ← findChar s ';' k
    guard (f > k)
    pure (f + 1, s!"--if-{str s j e}: {trimS (str s k f)}")).filter
    (fun (_, d) => !radiusTokenOk (trimS ((d.splitOn ": ").getLast?.getD "")))

/-- 大文字を含むブランド名。`allowEnvName` のときは `INNERFACE_DESIGN_DIR` のような
環境変数名(直後が `_` で、その次が ASCII の大文字か数字)を数えない(`brand.md`・`DESIGN.md`・`README.md` だけで使う)。
Markdown の斜体 `_INNERFACE_` は免除しない。 -/
def uppercaseBrandHits (s : Chars) (allowEnvName : Bool := false) : List (Nat × String) :=
  (findPat s [.alt [[.lit "Innerface"], [.lit "INNERFACE"], [.lit "InnerFace"]]]).filter fun (i, m) =>
    let e := i + m.length
    !(allowEnvName && m == "INNERFACE" && test s e (· == '_') &&
      test s (e + 1) (fun c => ('A' ≤ c && c ≤ 'Z') || c.isDigit))

/-! ## 空疎なバズワード・誇張コピーの走査 -/

/-- 英語は ASCII の大文字小文字を区別せず、前後が英数字でない所だけ数える。 -/
def buzzwordsEn : List String :=
  ["revolutionary", "game-changing", "gamechanger", "seamless", "seamlessly", "disruptive", "synergy", "synergies",
   "innovative", "cutting-edge", "bleeding-edge", "world-class", "best-in-class", "next-gen", "next-generation",
   "paradigm-shift", "paradigm shift", "supercharge", "unprecedented", "hyper-personalized",
   "game-changer", "game changer", "cutting edge", "world class", "next gen", "next generation"]

def forbiddenCopyJa : List String := ["圧倒的", "革新的", "画期的", "次世代の", "魔法のよう", "業界初", "世界初", "完全自動"]

/-- 禁止語の一覧を引く行だと示す語。 -/
def copyMetaMarkers : List String := ["バズワード", "禁止語", "禁止表現", "禁止コピー", "避ける表現", "空疎な"]

/-- 1 行の中の一致 `(開始, 終わり)`。 -/
def copyHitsInLine (s : Chars) : List (Nat × Nat) :=
  scanAll s fun i =>
    let en := buzzwordsEn.findSome? fun w => do
      guard (prevOk s i (fun c => !c.isAlphanum))
      let j ← litAt s i w true
      guard (!test s j Char.isAlphanum)
      pure j
    let j? := en.orElse (fun _ => forbiddenCopyJa.findSome? (litAt s i ·))
    j?.map (fun j => (j, j))

/-- 行のインラインコードの中身の区間 `[開始, 終わり)`(CommonMark のコードスパン)。
コードスパンの外の `\` は次の 1 文字をエスケープする(`` \` `` は開きにならない)。`k` 個続く `` ` `` の開きは、
後ろにちょうど `k` 個続く `` ` `` があるときだけ閉じる。閉じのない開きはスパンを作らず、その列を読み飛ばす。 -/
def inlineCodeSpans (s : Chars) : List (Nat × Nat) := Id.run do
  let tick (c : Char) : Bool := c == '`'
  let mut out : Array (Nat × Nat) := #[]
  let mut i := 0
  while i < s.size do
    if s[i]! == '\\' then
      i := i + 2
    else if tick s[i]! then
      let e := skipWhile s i tick
      let k := e - i
      -- 後ろの `` ` `` の列のうち、長さがちょうど k のものを探す
      let mut c := e
      let mut close : Option Nat := none
      while c < s.size && close.isNone do
        if tick s[c]! then
          let f := skipWhile s c tick
          if f - c == k then close := some c else c := f
        else c := c + 1
      match close with
      | some q => out := out.push (e, q); i := q + k
      | none => i := e
    else
      i := i + 1
  return out.toList

/-- 前段の判定(一致の候補があるか)。UTF-8 のバイト列を 1 回だけ走査し、英語は語頭(直前が英数字でない位置)で
先頭の文字が合う語だけ、日本語は 3 バイト文字の先頭で先頭バイトが合う語だけを比べる。右側の境界は見ないので、
本判定(`copyHitsInLine`)より広く拾う。 -/
def copyCandidate (text : String) : Bool := Id.run do
  let b := text.toUTF8
  let low (x : UInt8) : UInt8 := if 65 ≤ x && x ≤ 90 then x + 32 else x
  let alnum (x : UInt8) : Bool := (48 ≤ x && x ≤ 57) || (65 ≤ x && x ≤ 90) || (97 ≤ x && x ≤ 122)
  let en := buzzwordsEn.map String.toUTF8
  let ja := forbiddenCopyJa.map String.toUTF8
  let eqAt (i : Nat) (p : ByteArray) (ci : Bool) : Bool := Id.run do
    if i + p.size > b.size then return false
    for j in [0:p.size] do
      if (if ci then low b[i + j]! else b[i + j]!) != p[j]! then return false
    return true
  let mut prevAlnum := false
  for i in [0:b.size] do
    let x := b[i]!
    if x ≥ 0xE0 then
      if ja.any (fun p => p[0]! == x && eqAt i p false) then return true
    else if !prevAlnum && alnum x then
      if en.any (fun p => p[0]! == low x && eqAt i p true) then return true
    prevAlnum := alnum x
  return false

def isCopyDoc (path : String) : Bool := path.endsWith ".md" || path.endsWith "llms.txt"

/-- 1 ファイル分の指摘。文書(`.md`・`llms.txt`)で、インラインコードの中身が一致した禁止語 1 語とちょうど同じで
(前後の空白も他の語も含まない)、かつ同じ行に禁止語のメタ文脈の語があるときだけ免除する。UI のソースと HTML は免除しない。 -/
def copyFileHits (path text : String) : List String := Id.run do
  -- 前段: どの語も含まないファイルは行に分けない
  unless copyCandidate text do return []
  let doc := isCopyDoc path
  let mut out : Array String := #[]
  let mut n := 0
  for line in text.splitOn "\n" do
    n := n + 1
    unless copyCandidate line do continue
    let s := chars line
    let hits := copyHitsInLine s
    if hits.isEmpty then continue
    let spans := if doc && copyMetaMarkers.any (has line ·) then inlineCodeSpans s else []
    for (i, j) in hits do
      unless spans.any (fun (a, b) => a == i && b == j) do
        out := out.push s!"{path}:{n}: {str s i j}"
  return out.toList

/-- `:focus-visible` を含む規則の本体(`/[^{}]*:focus-visible[^{]*\{([^}]*)\}/g`)。 -/
def focusVisibleBlocks (s : Chars) : List (Nat × String) :=
  scanAll s fun i => do
    let j ← litAt s i ":focus-visible"
    let o ← findChar s '{' j
    let c ← findChar s '}' (o + 1)
    pure (c + 1, str s (o + 1) c)

def focusRingOk (body : String) : Bool :=
  !(findPat (chars body)
    [.lit "outline:", .ws, .alt [[.lit "none"], [.lit "2px solid var(--if-focus-ring)"]]]).isEmpty

def logoFlipHits (s : Chars) : List (Nat × String) :=
  findPat s [.alt [
    [.lit "scaleY(", .ws, .lit "-1", .ws, .lit ")"],
    [.lit "scale(", .ws, .lit "1", .ws, .lit ",", .ws, .lit "-1", .ws, .lit ")"],
    [.lit "rotate(", .ws, .lit "180deg", .ws, .lit ")"],
    [.lit "if-logo-flip"]]]

/-- 1 ファイル分の反スロップ指摘(分類, 文言)。拡張子で規則を選ぶ。 -/
def slopFileFindings (path ext : String) (s : Chars) : List (String × String) :=
  let tag (cat : String) (l : List (Nat × String)) : List (String × String) := l.map (fun (i, m) => (cat, hit path s i m))
  tag "transitionAll" (transitionAllHits s) ++
  tag "borderLeft" (borderLeftHits s) ++
  (if ext == "css" || ext == "tsx" then tag "omittedTransition" (omittedTransitionHits s (ext == "tsx")) else []) ++
  (if ext == "css" || ext == "ts" || ext == "tsx" then tag "radius" (radiusHits s) else [])

/-! ## JSON とトークン値 -/

def jget (j : Json) (path : List String) : Option Json := path.foldlM (fun j k => (j.getObjVal? k).toOption) j
def jstr (j : Json) (path : List String) : Option String := (jget j path).bind (·.getStr?.toOption)
def jkeys (j : Json) : List String :=
  match j.getObj? with
  | .ok o => o.keys.filter (fun k => !k.startsWith "$")
  | .error _ => []
def jstrs (j : Json) : List String :=
  match j.getArr? with
  | .ok a => a.toList.filterMap (·.getStr?.toOption)
  | .error _ => []

def need (o : Option α) (msg : String) : IO α :=
  match o with
  | some x => pure x
  | none => throw (IO.userError msg)

/-- `-0.015` → `-150` のように 10^4 倍した整数。小数 5 桁以上は丸めずに拒む。 -/
def parseDecE4 (v : String) : Option Int := do
  let cs := v.toList
  let (neg, cs) := if cs.head? == some '-' then (true, cs.tail) else (false, cs)
  let (ip, rest) := cs.span Char.isDigit
  let fp ← match rest with
    | [] => some []
    | '.' :: f => some f
    | _ => none
  guard (!ip.isEmpty && fp.all Char.isDigit && fp.length ≤ 4)
  let n ← (String.ofList (ip ++ fp ++ List.replicate (4 - fp.length) '0')).toNat?
  pure (if neg then -(n : Int) else n)

def parseNatSuffix (v suf : String) : Option Nat := (stripSuffix v suf).bind String.toNat?

def hexDigit (c : Char) : Option Nat :=
  let d := c.toLower
  if '0' ≤ d && d ≤ '9' then some (d.toNat - '0'.toNat)
  else if 'a' ≤ d && d ≤ 'f' then some (d.toNat - 'a'.toNat + 10)
  else none

def parseHex (v : String) : Option Rgb :=
  match v.toList with
  | ['#', a, b, c, d, e, f] => do
    pure ⟨(← hexDigit a) * 16 + (← hexDigit b), (← hexDigit c) * 16 + (← hexDigit d),
      (← hexDigit e) * 16 + (← hexDigit f)⟩
  | _ => none

/-- `rgba(r, g, b, a)` → 色と不透明度(10^4 倍)。 -/
def parseRgba (v : String) : Option (Rgb × Nat) := do
  guard (v.startsWith "rgba(" && v.endsWith ")")
  match ((String.ofList ((v.toList.drop 5).dropLast)).splitOn ",").map trimS with
  | [r, g, b, a] =>
    let (r, g, b) := ((← r.toNat?), (← g.toNat?), (← b.toNat?))
    let al ← parseDecE4 a
    guard (r ≤ 255 && g ≤ 255 && b ≤ 255 && 0 ≤ al && al ≤ 10000)
    pure (⟨r, g, b⟩, al.toNat)
  | _ => none

/-- `clamp(Arem, Brem + Cvw, Drem)`。 -/
def parseClamp (name v : String) : Option FluidClamp := do
  guard (v.startsWith "clamp(")
  let inner ← stripSuffix (dropS v 6) ")"
  match (inner.splitOn ",").map trimS with
  | [lo, mid, hi] =>
    match (mid.splitOn "+").map trimS with
    | [b, c] =>
      let mn ← (stripSuffix lo "rem").bind parseDecE4
      let ic ← (stripSuffix b "rem").bind parseDecE4
      let sl ← (stripSuffix c "vw").bind parseDecE4
      let mx ← (stripSuffix hi "rem").bind parseDecE4
      guard (0 ≤ mn && 0 ≤ ic && 0 ≤ sl && 0 ≤ mx)
      pure { name, minRemE4 := mn.toNat, interceptRemE4 := ic.toNat, slopeVwE4 := sl.toNat, maxRemE4 := mx.toNat }
    | _ => none
  | _ => none

/-- `{a.b.c}` の参照を 1 段たどる(build-tokens.mjs の `resolve`)。 -/
def resolveRef (tokens : Json) (v : String) : IO String :=
  if v.startsWith "{" && v.endsWith "}" then
    need (jstr tokens (((String.ofList ((v.toList.drop 1).dropLast)).splitOn ".") ++ ["$value"]))
      s!"未定義の参照: {v}"
  else pure v

/-- 層 a を土台に b の差分を重ねた、解決済みの Semantic 値(後の値が勝つ)。 -/
def semanticOf (tokens : Json) (layer : String) : IO (List (String × String)) := do
  let mut out : List (String × String) := []
  for l in (if layer == "b" then ["a", "b"] else ["a"]) do
    let g ← need (jget tokens ["semantic", l]) s!"tokens.json: semantic.{l} がない"
    for k in jkeys g do
      let v ← need (jstr g [k, "$value"]) s!"tokens.json: semantic.{l}.{k} に $value がない"
      out := (out.filter (·.1 != k)) ++ [(k, (← resolveRef tokens v))]
  return out

def lookupColor (m : List (String × String)) (k : String) : IO String :=
  need (List.lookup k m) s!"tokens.json: 色 {k} がない"

def hexOf (m : List (String × String)) (k : String) : IO Rgb := do
  let v ← lookupColor m k
  need (parseHex v) s!"tokens.json: {k} = {v} は #RRGGBB でない"

/-! ## リポジトリの走査 -/

def readOpt (root : FilePath) (rel : String) : IO (Option String) := do
  let p := root / rel
  if ← p.pathExists then return some (← IO.FS.readFile p) else return none

def readReq (root : FilePath) (rel : String) : IO String := do
  need (← readOpt root rel) s!"{rel} がない"

def parseJsonFile (root : FilePath) (rel : String) : IO Json := do
  match Json.parse (← readReq root rel) with
  | .ok j => pure j
  | .error e => throw (IO.userError s!"{rel}: JSON として読めない: {e}")

/-- `dirs` の下(`node_modules` は飛ばす)で拡張子が `exts` のファイル。パスは `root` からの相対で、並べ替え済み。 -/
def walkFiles (root : FilePath) (dirs : List String) (exts : List String) : IO (Array (String × String)) := do
  let mut out : Array (String × String) := #[]
  for d in dirs do
    let p := root / d
    unless ← p.isDir do continue
    for f in ← p.walkDir (fun q => pure (q.fileName != some "node_modules")) do
      if ← f.isDir then continue
      let ext := f.extension.getD ""
      if exts.contains ext then
        let rel := dropS f.toString (root.toString.length + 1)
        out := out.push (rel, ext)
  return out.qsort (fun a b => a.1 < b.1)

def bannedLogo : List String := ["logo-motion", "motion-mark", "calligraphic_exhale_aperture", "--if-logo-", ".if-logo-"]

def llmsKeys : List String :=
  ["#1148C8", "#F5B800", "#0F7356", "#E44A7E", ".if-layer-a", ".if-layer-b", "--if-contrast-high",
   "--if-space-fluid-md", "--if-text-fluid-h1", "--if-motion-duration-very-long", "--if-motion-easing-out",
   ".if-frosted-glass", "AiTag", "DisclosureSegmented", "HoldToRevokeButton", "GenerativePixelFoam",
   ".if-org-cell", "transition: all", "ZOOM 1.15", "三脚固定", "--if-tracking-display", "--if-tracking-caption"]

def skillKeys : List String :=
  ["AiTag", "すりガラスの 3 原則", "泡網目", "3D CG", "Do / Don't", "npm run build:brand", "--if-tracking-display"]

/-- 層 A・B のスコープ(`dist/tokens.css` と `foam.css`)。 -/
def layerScopes (tokensCss foamCss : String) : Bool × Bool × List String :=
  let selA := ".if-layer-a, [data-layer=\"a\"], :root, [data-if-layer=\"a\"] {"
  let selB := ".if-layer-b, [data-layer=\"b\"], [data-if-layer=\"b\"] {"
  let block (sel : String) : String :=
    let cs := chars tokensCss
    match findStr cs sel with
    | some i => str cs i ((findChar cs '}' i).getD cs.size)
    | none => ""
  let a := block selA
  let b := block selB
  let keys := ["bg-base", "bg-surface", "bg-frosted", "contrast-high", "contrast-medium", "contrast-low",
    "focus-ring", "ai-tag-bg", "ai-tag-border", "ai-tag-fg"]
  let missingA := keys.filter (fun k => !has a s!"--if-{k}:")
  let okA := a != "" && missingA.isEmpty && has foamCss selA &&
    inOrder a ["color-scheme: light;", "--if-focus-ring: var(--if-p-cobalt-600)"]
  let okB := b != "" && has foamCss selB && has b "--if-primary: var(--if-p-emerald-600)" &&
    inOrder b ["color-scheme: light;", "--if-focus-ring: var(--if-p-emerald-600)", "--if-ai-tag-fg: var(--if-p-emerald-text)"]
  (okA, okB,
    (if okA then [] else [s!"dist/tokens.css・foam.css: 層 A のスコープが不完全(欠け: {missingA})"]) ++
    (if okB then [] else ["dist/tokens.css・foam.css: 層 B のスコープが不完全"]))

/-- `@media (prefers-reduced-motion: reduce) { :root { … } }` の本体で 4 段階すべてが 1ms。 -/
def reducedAll1ms (css : String) : Bool :=
  let s := chars css
  let bodies := scanAll s fun i => do
    let j ← matchPats s i [.lit "@media (prefers-reduced-motion: reduce) {", .ws, .lit ":root {"]
    let c ← findChar s '}' j
    pure (c + 1, str s j c)
  match bodies.head? with
  | some (_, body) => ["short", "moderate", "long", "very-long"].all (fun k => has body s!"--if-motion-duration-{k}: 1ms;")
  | none => false

/-- `/\n<sel> \{([^}]*)\}/` の本体。 -/
def ruleBody (css sel : String) : String :=
  let s := chars css
  match findStr s s!"\n{sel} \{" with
  | some i => let o := i + sel.length + 3; str s o ((findChar s '}' o).getD s.size)
  | none => ""

def scanRepo (root : FilePath) : IO (TokensArtifact × List String) := do
  let tokens ← parseJsonFile root "tokens/tokens.json"
  let tokensCss ← readReq root "dist/tokens.css"
  let tailwindCss ← readReq root "dist/tailwind-theme.css"
  let foamCss ← readReq root "src/styles/foam.css"
  let dsCss ← readReq root "src/styles/design-system.css"
  let videoText ← readReq root "dist/video-tokens.json"
  let video ← match Json.parse videoText with
    | .ok j => pure j
    | .error e => throw (IO.userError s!"dist/video-tokens.json: JSON として読めない: {e}")
  let pkg ← parseJsonFile root "package.json"
  let manifest ← parseJsonFile root "brand/generated/manifest.json"
  let prim ← need (jget tokens ["primitive"]) "tokens.json: primitive がない"

  -- 1. コントラスト
  let primColor ← need (jget prim ["color"]) "tokens.json: primitive.color がない"
  let primMap ← (jkeys primColor).mapM fun k => do
    pure (k, (← need (jstr primColor [k, "$value"]) s!"tokens.json: primitive.color.{k}"))
  let semA ← semanticOf tokens "a"
  let semB ← semanticOf tokens "b"
  let pairsJ ← need ((jget tokens ["contrast", "pairs"]).bind (·.getArr?.toOption)) "tokens.json: contrast.pairs がない"
  let pairs ← pairsJ.toList.mapM fun p => do
    let layer ← need (jstr p ["layer"]) "contrast.pairs: layer がない"
    let fg ← need (jstr p ["fg"]) "contrast.pairs: fg がない"
    let bg ← need (jstr p ["bg"]) "contrast.pairs: bg がない"
    let level ← match jstr p ["level"] with
      | some "AA" => pure ContrastLevel.AA
      | some "AAA" => pure ContrastLevel.AAA
      | l => throw (IO.userError s!"contrast.pairs: level {l} は AA / AAA でない")
    let m := if layer == "primitive" then primMap else if layer == "b" then semB else semA
    pure ({ label := s!"{layer}: {fg} on {bg}", fg := (← hexOf m fg), bg := (← hexOf m bg), level } : ContrastPair)
  let mut aiTags : List AiTagComposite := []
  for (l, m) in [("a", semA), ("b", semB)] do
    let tagBg ← lookupColor m "ai-tag-bg"
    let (tint, alpha) ← need (parseRgba tagBg) s!"semantic.{l}.ai-tag-bg = {tagBg} は rgba() でない"
    let fg ← hexOf m "ai-tag-fg"
    for base in ["bg-base", "bg-surface"] do
      let under ← hexOf m base
      let t : AiTagComposite :=
        { label := s!"{l}: ai-tag-fg on ai-tag-bg + {base}", fg, tintRgb := tint, underBg := under, tintAlphaE4 := alpha }
      aiTags := aiTags ++ [t]
  let (scopeA, scopeB, scopeFindings) := layerScopes tokensCss foamCss
  let pairFindings := (pairs.filter (fun p => !meetsContrast p.fg p.bg p.level)).map
    (fun p => s!"tokens/tokens.json: contrast {p.label} が {match p.level with | .AA => "AA" | .AAA => "AAA"} に届かない")
  let tagFindings := (aiTags.filter (fun t => !meetsContrast t.fg (alphaComposite t.tintRgb t.tintAlphaE4 t.underBg) .AA)).map
    (fun t => s!"tokens/tokens.json: {t.label} が AA に届かない")

  -- 2. Fluid(既知の名前は昇順、知らない名前は後ろへ)
  let fluidList (group : String) (order : List String) : IO (List FluidClamp × List String) := do
    let g ← need (jget prim [group]) s!"tokens.json: primitive.{group} がない"
    let keys := jkeys g
    let names := order.filter keys.contains ++ keys.filter (!order.contains ·)
    let items ← names.mapM fun k => do
      let v ← need (jstr g [k, "$value"]) s!"tokens.json: {group}.{k} に $value がない"
      need (parseClamp k v) s!"tokens.json: {group}.{k} = {v} は clamp(Arem, Brem + Cvw, Drem) でない(小数は 4 桁まで)"
    let css := if group == "space-fluid" then "--if-space-fluid-" else "--if-text-fluid-"
    let tw := if group == "space-fluid" then "--spacing-fluid-" else "--text-fluid-"
    let miss := names.filterMap fun k =>
      let v := jstr g [k, "$value"] |>.getD ""
      if !has tokensCss s!"{css}{k}: {v};" then some s!"dist/tokens.css: {css}{k} が tokens.json と違う"
      else if !has tailwindCss s!"{tw}{k}: var({css}{k});" then some s!"dist/tailwind-theme.css: {tw}{k} がない"
      else none
    pure (items, miss)
  let (spaces, spaceMiss) ← fluidList "space-fluid" ["xs", "sm", "md", "lg", "xl"]
  let (texts, textMiss) ← fluidList "text-fluid" ["body", "h2", "h1", "display"]
  let fluidMissCss := (spaceMiss ++ textMiss).filter (·.startsWith "dist/tokens.css")
  let fluidMissTw := (spaceMiss ++ textMiss).filter (·.startsWith "dist/tailwind")

  -- 3. 光学トラッキング
  let trackKeys := ["display", "heading", "body", "caption", "display-latin", "heading-latin"]
  let track ← trackKeys.mapM fun k => do
    let v ← need (jstr prim ["tracking", k, "$value"]) s!"tokens.json: tracking.{k} がない"
    let e ← need ((stripSuffix v "em").bind parseDecE4) s!"tokens.json: tracking.{k} = {v} は em の小数(4 桁まで)でない"
    pure (k, v, e)
  let tv (k : String) : String := ((track.find? (·.1 == k)).map (·.2.1)).getD ""
  let te (k : String) : Int := ((track.find? (·.1 == k)).map (·.2.2)).getD 0
  let cssVars := trackKeys.all (fun k => has tokensCss s!"--if-tracking-{k}: {tv k};")
  let tc := chars tokensCss
  let langEn := !(findPat tc [.lit ":lang(en) {", .ws, .lit "--if-tracking-display: var(--if-tracking-display-latin);", .ws,
    .lit "--if-tracking-heading: var(--if-tracking-heading-latin);", .ws, .lit "}"]).isEmpty
  let langJa := !(findPat tc [.lit ":lang(ja) {", .ws, .lit s!"--if-tracking-display: {tv "display"};", .ws,
    .lit s!"--if-tracking-heading: {tv "heading"};", .ws, .lit "}"]).isEmpty
  let twTrack := trackKeys.all (fun k => has tailwindCss s!"--tracking-{k}: var(--if-tracking-{k});")
  let vt := (jget video ["primitives", "tracking"]).getD Json.null
  let videoTrack := (jkeys vt).length == 6 && trackKeys.all (fun k => jstr vt [k] == some (tv k))
  let trackFindings :=
    (if cssVars then [] else ["dist/tokens.css: --if-tracking-* の 6 変数が tokens.json と違う"]) ++
    (if langEn then [] else ["dist/tokens.css: :lang(en) が display / heading を -latin へ切り替えていない"]) ++
    (if langJa then [] else ["dist/tokens.css: :lang(ja) が和文の値へ戻していない"]) ++
    (if twTrack then [] else ["dist/tailwind-theme.css: --tracking-* の 6 変数がない"]) ++
    (if videoTrack then [] else ["dist/video-tokens.json: primitives.tracking が tokens.json と違う"])

  -- 4. 角丸とモーション
  let radius ← need (jget prim ["radius"]) "tokens.json: primitive.radius がない"
  let rpx (k : String) : IO Nat := need ((jstr radius [k, "$value"]).bind (parseNatSuffix · "px")) s!"tokens.json: radius.{k} が px の整数でない"
  let dur ← need (jget prim ["motion-duration"]) "tokens.json: primitive.motion-duration がない"
  let dms (k : String) : IO Nat := need ((jstr dur [k, "$value"]).bind (parseNatSuffix · "ms")) s!"tokens.json: motion-duration.{k} が ms の整数でない"
  let easing ← need (jget prim ["motion-easing"]) "tokens.json: primitive.motion-easing がない"
  let glass := ruleBody dsCss ".if-frosted-glass"
  let frosted := [ "background: var(--if-bg-frosted)", "border: 1px solid var(--if-contrast-low)",
    "border-radius: var(--if-radius-control)", "-webkit-backdrop-filter: blur(12px) saturate(140%)",
    "backdrop-filter: blur(12px) saturate(140%)"].all (has glass)
  let dc := chars dsCss
  let fallback := !(findPat dc [.lit "@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {",
    .ws, .lit ".if-frosted-glass { background: rgba(246, 246, 245, 0.96); }"]).isEmpty
  let tag := ruleBody dsCss ".if-ai-tag"
  let aiTagRule := has dsCss ".if-ai-tag--sm" && has dsCss ".if-ai-tag--md" &&
    [ "border-radius: var(--if-radius-pill)", "background: var(--if-ai-tag-bg)", "border: 1px solid var(--if-ai-tag-border)",
      "color: var(--if-ai-tag-fg)", "font-weight: 600", "white-space: nowrap"].all (has tag)
  let rm : RadiusMotion := {
    radiusCount := (jkeys radius).length, radiusNonePx := (← rpx "none"), radiusControlPx := (← rpx "control"),
    radiusPillPx := (← rpx "pill"), shortMs := (← dms "short"), moderateMs := (← dms "moderate"), longMs := (← dms "long"),
    veryLongMs := (← dms "very-long"), easingCount := (jkeys easing).length,
    tokensCssReducedAll1ms := reducedAll1ms tokensCss, designSystemCssReducedAll1ms := reducedAll1ms dsCss,
    hasFrostedGlassRule := frosted, hasFrostedFallbackRule := fallback, hasAiTagRule := aiTagRule }
  let rmFindings :=
    (if rm.tokensCssReducedAll1ms then [] else ["dist/tokens.css: reduce で 4 段階モーションが 1ms にならない"]) ++
    (if rm.designSystemCssReducedAll1ms then [] else ["src/styles/design-system.css: reduce で 4 段階モーションが 1ms にならない"]) ++
    (if frosted then [] else ["src/styles/design-system.css: .if-frosted-glass の宣言が欠けている"]) ++
    (if fallback then [] else ["src/styles/design-system.css: すりガラスの @supports not 代替がない"]) ++
    (if aiTagRule then [] else ["src/styles/design-system.css: .if-ai-tag / --sm / --md の宣言が欠けている"])

  -- 5. 反スロップ静的走査
  let srcFiles ← walkFiles root ["src", "dist", ".storybook"] ["css", "ts", "tsx", "js", "mjs"]
  let mut slop : List (String × String) := []
  let mut copy : List String := []
  for (rel, ext) in srcFiles do
    let t ← readReq root rel
    slop := slop ++ slopFileFindings rel ext (chars t)
    if (ext == "ts" || ext == "tsx") && (rel.startsWith "src/" || rel.startsWith ".storybook/") then
      copy := copy ++ copyFileHits rel t
  -- 対外・正本文書(前 5 本は必須、README 2 本はあれば読む)。必須の文書が欠けても例外にはせず、
  -- 指摘に出す。`scannedCopyDocs` は必須の文書だけを数え、欠けた文書はヒットにも数えるので、
  -- README があっても必須の 1 本が欠ければ `slop.noBuzzwordsOrForbiddenCopy` が二重に落ちる(終了コード 1)
  let mut copyDocs := 0
  let mut missingCopyDocs : List String := []
  for (rel, req) in [("brand.md", true), ("DESIGN.md", true), ("llms.txt", true),
      ("skills/innerface-design-knowledge/SKILL.md", true), ("brand/guide-template.html", true),
      ("README.md", false), ("specs/README.md", false)] do
    match ← readOpt root rel with
    | some t =>
      if req then copyDocs := copyDocs + 1
      copy := copy ++ copyFileHits rel t
    | none => if req then missingCopyDocs := missingCopyDocs ++ [s!"{rel}: ファイルがない"]
  let defs := chars tokensCss
  slop := slop ++ (radiusDefinitionHits defs).map (fun (i, m) => ("radius", hit "dist/tokens.css" defs i m))
  -- 重複は 1 件にまとめる(旧テストの Set と同じ)
  slop := slop.eraseDups
  let mut upper : List String := []
  let upperFiles ← walkFiles root ["src", "dist", ".storybook", "tokens"] ["css", "ts", "tsx", "js", "mjs", "json"]
  let upperDocs := ["brand.md", "DESIGN.md", "README.md"]
  for rel in upperFiles.toList.map (·.1) ++ ["llms.txt", "skills/innerface-design-knowledge/SKILL.md"] ++ upperDocs do
    match ← readOpt root rel with
    | some t =>
      -- 該当したファイルだけ `Chars` に展開して行番号を出す
      if has t "Innerface" || has t "INNERFACE" || has t "InnerFace" then
        let s := chars t
        upper := upper ++ (uppercaseBrandHits s (upperDocs.contains rel)).map (fun (i, m) => hit rel s i m)
    -- README.md はテストの一時コピーにないので、なければ飛ばす
    | none => unless rel == "README.md" do upper := upper ++ [s!"{rel}: ファイルがない"]
  let blocks := focusVisibleBlocks dc
  let badFocus := (blocks.filter (fun (_, b) => !focusRingOk b)).map
    (fun (i, b) => hit "src/styles/design-system.css" dc i s!":focus-visible が var(--if-focus-ring) を使わない \{{trimS b}}")

  -- ロゴの反転・廃止したロゴアニメ
  let mut logo : List String := (logoFlipHits dc).map (fun (i, m) => hit "src/styles/design-system.css" dc i s!"上下反転・180° 回転: {m}")
  for f in ["src/motion/logo-vector-motion.ts", "dist/logo-motion.js", "dist/logo-motion.d.ts",
      "brand/generated/logos/motion-mark-a.svg", "brand/generated/logos/motion-mark-b.svg"] do
    if ← (root / f).pathExists then logo := logo ++ [s!"{f}: 廃止したロゴアニメのファイルが残っている"]
  if (jget pkg ["exports", "./logo-motion"]).isSome then logo := logo ++ ["package.json: exports に ./logo-motion がある"]
  if (jget prim ["logo-motion"]).isSome then logo := logo ++ ["tokens/tokens.json: primitive に logo-motion がある"]
  if has (← readReq root "dist/motion-tokens.js") "\"logo\":" then logo := logo ++ ["dist/motion-tokens.js: motion.logo がある"]
  unless jstrs ((jget manifest ["lockups"]).getD Json.null) == ["symbol", "wordmark", "combo-horizontal", "combo-stacked", "micro-app"] do
    logo := logo ++ ["brand/generated/manifest.json: lockups が 5 種(symbol・wordmark・combo-horizontal・combo-stacked・micro-app)でない"]
  let logoFiles ← walkFiles root ["src", "dist", "brand/generated"] ["css", "ts", "tsx", "js", "mjs", "json", "svg", "html"]
  for rel in logoFiles.toList.map (·.1) ++ ["brand/guide-template.html"] do
    -- `brand/guide-template.html` が欠けた場合は、コピー走査が指摘する
    let some t ← readOpt root rel | continue
    for b in bannedLogo do
      if has t b then logo := logo ++ [s!"{rel}: {b}"]

  -- Dosis(ブランド書体は Newsreader)
  let mut dosis : List String := []
  unless jstrs ((jget prim ["font", "brand", "$value"]).getD Json.null) == ["Newsreader", "serif"] do
    dosis := dosis ++ ["tokens/tokens.json: font.brand が [\"Newsreader\", \"serif\"] でない"]
  for f in ["assets/fonts/newsreader-latin-opsz-wght.woff2", "assets/fonts/Newsreader[opsz,wght].ttf", "assets/fonts/licenses.md"] do
    unless ← (root / f).pathExists do dosis := dosis ++ [s!"{f}: ファイルがない"]
  let dosisFiles ← walkFiles root ["src", "dist", ".storybook", "scripts", "tokens"]
    ["css", "ts", "tsx", "js", "mjs", "json", "html", "py"]
  for rel in dosisFiles.toList.map (·.1) ++ ["brand/index.html"] do
    let t ← readReq root rel
    if hasAsciiCI t "dosis" then
      let s := chars t
      for (i, m) in findPat s [.ilit "dosis"] do dosis := dosis ++ [hit rel s i m]

  -- 同梱文書と動画トークン
  let mut docs : List String := []
  let version := (jstr pkg ["version"]).getD ""
  let files := jstrs ((jget pkg ["files"]).getD Json.null)
  for f in ["llms.txt", "skills", "dist"] do
    unless files.contains f do docs := docs ++ [s!"package.json: files に {f} がない"]
  for v in ["--ease-if-motion-out:", "--duration-if-motion-very-long:", "--color-if-contrast-high:"] do
    unless has tailwindCss v do docs := docs ++ [s!"dist/tailwind-theme.css: {v} がない"]
  unless jstr pkg ["exports", "./video-tokens"] == some "./dist/video-tokens.json" do
    docs := docs ++ ["package.json: exports[\"./video-tokens\"] が ./dist/video-tokens.json でない"]
  match ← readOpt root "llms.txt" with
  | none => docs := docs ++ ["llms.txt: ファイルがない"]
  | some llms =>
    unless has llms s!"@innerface/design-system v{version}" do docs := docs ++ [s!"llms.txt: 版が package.json の {version} と違う"]
    for k in llmsKeys do
      unless has llms k do docs := docs ++ [s!"llms.txt: {k} がない"]
  match ← readOpt root "skills/innerface-design-knowledge/SKILL.md" with
  | none => docs := docs ++ ["SKILL.md: ファイルがない"]
  | some skill =>
    let ls := skill.splitOn "\n"
    let front := ls.length ≥ 5 && ls[0]! == "---" && ls[1]! == "name: innerface-design-knowledge" &&
      ls[2]!.startsWith "description: " && ls[2]!.length > 13 && ls[3]! == "---"
    unless front do docs := docs ++ ["SKILL.md: frontmatter(name・description)の形が違う"]
    unless has skill s!"v{version}" do docs := docs ++ [s!"SKILL.md: 版が package.json の {version} と違う"]
    for k in skillKeys do
      unless has skill k do docs := docs ++ [s!"SKILL.md: {k} がない"]
    unless ls.any (fun l => inOrder l ["--if-tracking-display", "`-caption`"]) do
      docs := docs ++ ["SKILL.md: --if-tracking-display の行に `-caption` がない"]
  let vs := chars videoText
  let digit : Pat := .oneOf "0123456789"
  let leaks := (findPat vs [.lit "/home/"]) ++ (findPat vs [.oneOf "ABCDEFGHIJKLMNOPQRSTUVWXYZ", .lit ":\\\\"]) ++
    (findPat vs [digit, digit, digit, digit, .lit "-", digit, digit, .lit "-", digit, digit, .lit "T"])
  docs := docs ++ leaks.map (fun (i, m) => hit "dist/video-tokens.json" vs i s!"絶対パスか時刻: {m}")
  let vj (p : List String) : String := ((jget video p).map Json.compress).getD "null"
  let mj (p : List String) : String := ((jget manifest p).map Json.compress).getD "null"
  let semJson (m : List (String × String)) : String := (Json.mkObj (m.map (fun (k, v) => (k, Json.str v)))).compress
  let master ← readOpt root ((jstr video ["symbol", "masterPath"]).getD "brand/masters/symbol-master.svg")
  let inkBoxAttr := "25 20.78 231 235.5"
  let logoPaths := ["a", "b"].flatMap fun l =>
    let lg := (jget video ["layers", l, "logos"]).getD Json.null
    (jkeys lg).filterMap (fun k => jstr lg [k])
  let mut missingLogos : List String := []
  for p in logoPaths do
    unless ← (root / p).pathExists do missingLogos := missingLogos ++ [p]
  let videoChecks : List (Bool × String) := [
    (jstr video ["schemaVersion"] == some "1.0.0", "schemaVersion が 1.0.0 でない"),
    (jstr video ["designSystemVersion"] == some version, "designSystemVersion が package.json と違う"),
    (jstr video ["brand", "name"] == some "innerface", "brand.name が innerface でない"),
    (vj ["symbol", "viewBox"] == "[0,0,256,256]", "symbol.viewBox が [0, 0, 256, 256] でない"),
    (vj ["symbol", "inkBox"] == "[" ++ ",".intercalate (inkBoxAttr.splitOn " ") ++ "]", s!"symbol.inkBox が {inkBoxAttr} でない"),
    (vj ["symbol", "name"] == "\"F01\"" && vj ["symbol", "upright"] == "true" && vj ["symbol", "forbidFlip"] == "true" &&
      vj ["symbol", "forbidRotate180"] == "true", "symbol が F01・正立・反転禁止・180° 回転禁止でない"),
    (["a", "b"].all (fun l => (jget video ["layers", l, "logos", "motionMark"]).isNone &&
      (jget video ["layers", l, "orientation"]).isNone), "layers にモーションマークか向きの区別が残っている"),
    (vj ["layers", "a", "semantic"] == semJson semA && vj ["layers", "b", "semantic"] == semJson semB,
      "layers.*.semantic が tokens.json の層 a・b と違う"),
    (["color", "font", "space", "radius"].all (fun k => (jkeys ((jget video ["primitives", k]).getD Json.null)).length > 2),
      "primitives の color・font・space・radius が欠けている"),
    (vj ["primitives", "font", "brand"] == "[\"Newsreader\",\"serif\"]", "primitives.font.brand が Newsreader でない"),
    (jkeys ((jget video ["motion", "scale"]).getD Json.null) == ["duration", "easing"], "motion.scale が duration・easing でない"),
    ((jget video ["motion", "logo"]).isNone && (jget video ["symbol", "vectorMotion"]).isNone && (jget video ["logo"]).isNone,
      "ロゴアニメのトークン(motion.logo・symbol.vectorMotion・logo)が残っている"),
    (["a", "b"].all (fun l => vj ["layers", l, "gradient", "stops"] == mj ["colorways", s!"layer-{l}", "gradient"] &&
      vj ["layers", l, "gradient", "offsets"] == mj ["colorways", s!"layer-{l}", "offsets"]),
      "layers.*.gradient が brand/generated/manifest.json と違う"),
    (mj ["orientation"] == "{\"forbidFlip\":true,\"forbidRotate180\":true,\"upright\":true}", "manifest.orientation が正立・反転禁止でない"),
    (vj ["brand", "clearspaceRatio"] == mj ["geometry", "clearspace", "ratio"] &&
      vj ["brand", "comboGapRatio"] == mj ["geometry", "comboHorizontal", "gap"] &&
      jstr manifest ["geometry", "comboHorizontal", "gapBasis"] == some "symbol ink width",
      "brand の clearspaceRatio・comboGapRatio が manifest と違う"),
    (mj ["geometry", "symbolInkBox"] == vj ["symbol", "inkBox"], "manifest.geometry.symbolInkBox が symbol.inkBox と違う"),
    ((master.map (fun m => has m "viewBox=\"0 0 256 256\"" && has m s!"data-ink-box=\"{inkBoxAttr}\"")).getD false,
      "原版 SVG の viewBox・data-ink-box が違う"),
    (logoPaths.length == 16 && missingLogos.isEmpty, s!"ロゴのパスが 16 本でないか実在しない({logoPaths.length} 本、欠け: {missingLogos})") ]
  docs := docs ++ (videoChecks.filter (!·.1)).map (fun (_, m) => s!"dist/video-tokens.json: {m}")

  -- 6. OKLab 知覚色差
  let accents (l : String) (m : List (String × String)) : IO (List (String × Rgb)) :=
    ["primary", "accent-text", "air-strong", "air-soft", "foam-main", "foam-light"].mapM
      (fun k => do pure (s!"{l}:{k}", (← hexOf m k)))
  let ok : OklabSet := {
    layerBPrimary := (← hexOf semB "primary"), layerAPrimary := (← hexOf semA "primary"),
    layerBAccents := (← accents "b" semB), layerAAccents := (← accents "a" semA),
    bgBase := (← hexOf semA "bg-base"), bgSurface := (← hexOf semA "bg-surface"),
    inkHigh := (← hexOf semA "contrast-high"), inkMedium := (← hexOf semA "contrast-medium") }
  let e6 (n : Nat) : String :=
    let f := toString (n % 1000000 + 1000000)
    s!"{n / 1000000}.{String.ofList (f.toList.drop 1)}"
  let isqrt (n : Nat) : Nat := Id.run do
    -- 二分探索の床平方根(表示用)
    let mut lo := 0
    let mut hi := n + 1
    while lo + 1 < hi do
      let m := (lo + hi) / 2
      if m * m ≤ n then lo := m else hi := m
    return lo
  let dist (p q : Rgb) : String := e6 (isqrt (oklabDistSqE12 p q))
  let oklabFindings :=
    (if meetsOklabDist ok.layerBPrimary ok.layerAPrimary 200000 then []
     else [s!"tokens/tokens.json: OKLab 層 B primary と層 A primary の距離 {dist ok.layerBPrimary ok.layerAPrimary} < 0.20"]) ++
    (ok.layerBAccents.flatMap fun b => ok.layerAAccents.filterMap fun c =>
      if meetsOklabDist b.2 c.2 150000 then none
      else some s!"tokens/tokens.json: OKLab {b.1} と {c.1} の距離 {dist b.2 c.2} < 0.15(2 層を取り違える)") ++
    ((ok.layerBAccents ++ ok.layerAAccents).filterMap fun c =>
      if oklabChromaSqE12 c.2 ≥ 70000 * 70000 then none
      else some s!"tokens/tokens.json: OKLab {c.1} の彩度 {e6 (isqrt (oklabChromaSqE12 c.2))} < 0.07") ++
    ([("bg-base", ok.bgBase, "contrast-high", ok.inkHigh, 700000), ("bg-surface", ok.bgSurface, "contrast-high", ok.inkHigh, 700000),
      ("bg-base", ok.bgBase, "contrast-medium", ok.inkMedium, 500000),
      ("bg-surface", ok.bgSurface, "contrast-medium", ok.inkMedium, 500000)].filterMap fun (bn, bg, inkN, ink, lim) =>
      if meetsOklabDeltaL bg ink lim then none
      else some s!"tokens/tokens.json: OKLab {bn} と {inkN} の明度差 {e6 (oklabDeltaLE6 bg ink)} < {e6 lim}")

  let cat (c : String) := (slop.filter (·.1 == c)).map (·.2)
  let artifact : TokensArtifact := {
    name := s!"repo:{root}"
    contrast := { pairs, aiTagComposites := aiTags, hasLayerAScope := scopeA, hasLayerBScope := scopeB }
    fluid := { spaces, texts, tokensCssSynced := fluidMissCss.isEmpty, tailwindSynced := fluidMissTw.isEmpty }
    tracking := {
      jaDisplayEmE4 := te "display", jaHeadingEmE4 := te "heading", jaBodyEmE4 := te "body", jaCaptionEmE4 := te "caption",
      enDisplayEmE4 := te "display-latin", enHeadingEmE4 := te "heading-latin", enBodyEmE4 := te "body",
      enCaptionEmE4 := te "caption", cssHasLangEnSwitch := cssVars && langEn, cssHasLangJaReset := langJa,
      tailwindSynced := twTrack, videoTokensSynced := videoTrack }
    radiusMotion := rm
    slop := {
      scannedFiles := srcFiles.size, focusVisibleRuleCount := blocks.length,
      transitionAllHits := (cat "transitionAll").length, omittedTransitionPropHits := (cat "omittedTransition").length,
      borderLeftStripHits := (cat "borderLeft").length, nonStandardRadiusHits := (cat "radius").length,
      uppercaseBrandHits := upper.length, invalidFocusVisibleHits := badFocus.length,
      logoFlipOrLegacyMotionHits := logo.length, dosisHits := dosis.length,
      docsAndVideoTokensViolationHits := docs.length,
      buzzwordOrForbiddenCopyHits := copy.length + missingCopyDocs.length, scannedCopyDocs := copyDocs }
    oklab := ok }
  let findings := scopeFindings ++ pairFindings ++ tagFindings ++ fluidMissCss ++ fluidMissTw ++ trackFindings ++
    rmFindings ++ (cat "transitionAll").map ("transition: all — " ++ ·) ++
    (cat "omittedTransition").map ("transition のプロパティ省略 — " ++ ·) ++
    (cat "borderLeft").map ("左端の色帯 — " ++ ·) ++ (cat "radius").map ("角丸 3 値以外 — " ++ ·) ++
    upper.map ("大文字のブランド名 — " ++ ·) ++ badFocus ++ logo.map ("ロゴ — " ++ ·) ++ dosis.map ("Dosis — " ++ ·) ++
    docs.map ("文書・動画トークン — " ++ ·) ++ copy.map ("空疎なバズワード・誇張コピー — " ++ ·) ++
    missingCopyDocs.map ("走査する文書 — " ++ ·) ++ oklabFindings
  return (artifact, findings)

/-! ## 走査規則の自己検査 -/

/-- (拡張子, 文字列, [transition: all, プロパティ省略, 左端の色帯, 角丸]) の期待件数。
期待値は旧 `tests/tokens.test.mjs` の正規表現で数えた値。 -/
def slopCorpus : List (String × String × List Nat) := [
  ("css", ".a { transition: all 1s; }", [1, 0, 0, 0]),
  ("css", ".a { TRANSITION-PROPERTY : ALL; }", [1, 0, 0, 0]),
  ("tsx", "<div className=\"transition-all duration-200\" />", [1, 0, 0, 0]),
  ("css", ".a { transition: allow 1s; }", [0, 0, 0, 0]),
  ("css", ".a { transition: opacity 200ms var(--if-ease-out), transform 1s cubic-bezier(0.2, 0, 0, 1); }", [0, 0, 0, 0]),
  ("css", ".a { transition: 200ms ease; }", [0, 1, 0, 0]),
  ("css", ".a { transition: opacity 1s, 2s linear, none; }", [0, 1, 0, 0]),
  ("tsx", "<i style={{ transition: \"var(--if-dur-press) ease\" }} />", [0, 1, 0, 0]),
  ("css", ".a { -webkit-transition: 1s; }", [0, 0, 0, 0]),
  ("css", ".a { border-left: 4px solid red; }", [0, 0, 1, 0]),
  ("css", ".a { border-left: 1px solid red; border-left-width: 3px; }", [0, 0, 1, 0]),
  ("tsx", "<b className=\"border-l-4 border-l-[3px]\" style={{ borderLeft: \"1px solid\" }} />", [0, 0, 3, 0]),
  ("css", ".a { border-radius: 4px; }", [0, 0, 0, 1]),
  ("css", ".a { border-top-left-radius: var(--if-radius-pill); border-radius: var(--if-radius-control) 8px; }", [0, 0, 0, 0]),
  ("css", ".a { clip-path: inset(0 round 6px); }", [0, 0, 0, 1]),
  ("css", ".a { clip-path: inset(0 round var(--if-radius-control)); }", [0, 0, 0, 0]),
  ("tsx", "<p className=\"rounded-lg\" />", [0, 0, 0, 1]),
  ("tsx", "<p className=\"rounded-pill rounded-none\" />", [0, 0, 0, 0]),
  ("tsx", "<p style={{ borderRadius: 12 }} />", [0, 0, 0, 1]),
  ("tsx", "<p style={{ borderRadius: \"999px\" }} />", [0, 0, 0, 0]),
  ("ts", "const r = { borderRadius: \"var(--if-c-button-radius-pill)\" };", [0, 0, 0, 0]),
  ("js", ".a { border-radius: 3px; transition: 1s; }", [0, 0, 0, 0]) ]

/-- 浮動小数の OKLab(sRGB の式から直接計算する参照値)。整数版の精度を測るためだけに使う。 -/
def oklabFloat (c : Rgb) : Float × Float × Float :=
  let lin (v : Nat) : Float :=
    let x := v.toFloat / 255
    if x ≤ 0.04045 then x / 12.92 else Float.pow ((x + 0.055) / 1.055) 2.4
  let (r, g, b) := (lin c.r, lin c.g, lin c.b)
  let l := Float.cbrt (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  let m := Float.cbrt (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  let s := Float.cbrt (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
   1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
   0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)

/-- 各チャンネル `steps` 段(0〜255 を等分)の色で、整数版と浮動小数版の差の最大(10^9 倍)。
引数を取るのは、起動時に評価される定数にしないため(`--repo` の起動を遅くしない)。 -/
def oklabMaxErrE9 (steps : Nat) : Nat := Id.run do
  let mut worst : Float := 0
  let ch (i : Nat) : Nat := i * 255 / (steps - 1)
  for i in [0:steps] do
    for j in [0:steps] do
      for k in [0:steps] do
        let c : Rgb := ⟨ch i, ch j, ch k⟩
        let p := toOklabE6 c
        let (fl, fa, fb) := oklabFloat c
        let d (x : Int) (y : Float) : Float := Float.abs (Float.ofInt x / 1000000 - y)
        worst := max worst (max (d p.L fl) (max (d p.a fa) (d p.b fb)))
  return (worst * 1000000000).ceil.toUInt64.toNat

/-- (パス, 1 行以上の文字列, 期待件数)。免除は「文書」かつ「インラインコードの中」かつ「同じ行にメタ文脈の語」のときだけ。 -/
def copyCorpus : List (String × String × Nat) := [
  ("brand.md", "Experience a seamless workflow.", 1),
  ("brand.md", "REVOLUTIONARY and Game-Changing UI, a GameChanger", 3),
  ("brand.md", "seamlessly built synergies", 2),
  ("brand.md", "seamlessness innovatively synergyX supercharged nextgen", 0),
  ("brand.md", "next-generation と next-gen、paradigm shift と paradigm-shift", 4),
  ("brand.md", "圧倒的な速さと革新的な体験", 2),
  ("DESIGN.md", "次世代の UI・業界初・世界初・完全自動・魔法のような・画期的", 6),
  ("brand.md", "空疎な英語バズワード（`revolutionary`・`seamless`・`synergy`）と誇張の禁止表現（`圧倒的`・`業界初`）を検査します", 0),
  ("llms.txt", "禁止語: `disruptive`, `world-class`", 0),
  ("brand.md", "Experience a `seamless` workflow", 1),
  ("DESIGN.md", "この revolutionary な画面では黒ベタを禁止します", 1),
  ("DESIGN.md", "バズワード `synergy` は避け、地の文の unprecedented も数える", 1),
  ("src/components/X.tsx", "const t = \"`seamless` はバズワード\";", 1),
  ("src/components/X.tsx", "<p>\"seamless\" sharing</p>", 1),
  ("brand/guide-template.html", "<p>禁止語 <code>`cutting-edge`</code></p>", 1),
  ("brand.md", "(Seamless)・非 seamless・Hyper-Personalized\n2 行目は best-in-class", 4),
  ("brand.md", "innerface は言いにくい本音を周囲へ伝えます。", 0),
  -- エスケープした `` ` ``・閉じのない `` ` `` で偶奇がずれても、地の文の語は免除しない
  ("brand.md", "禁止語 \\`xy` revolutionary `z`", 1),
  ("brand.md", "禁止語 ``a` revolutionary", 1),
  ("brand.md", "禁止語 ``seamless`` と \\\\`synergy`", 0),
  -- メタ文脈の語があっても、複数語のインラインコードは免除しない
  ("brand.md", "空疎な宣伝文 `a seamless revolutionary app`", 2),
  ("brand.md", "a game changer, a game-changer, cutting edge, world class, next gen, next generation", 6) ]

def selfTest : IO Bool := do
  let mut ok := true
  for (path, text, expect) in copyCorpus do
    let got := (copyFileHits path text).length
    unless got == expect do
      IO.eprintln s!"  SELF-TEST FAILED: copy {path}: {text} got {got} expected {expect}"
      ok := false
  for (ext, text, expect) in slopCorpus do
    let f := slopFileFindings "corpus" ext (chars text)
    let got := ["transitionAll", "omittedTransition", "borderLeft", "radius"].map (fun c => (f.filter (·.1 == c)).length)
    unless got == expect do
      IO.eprintln s!"  SELF-TEST FAILED: {text} got {got} expected {expect}"
      ok := false
  let checks : List (String × Bool) := [
    ("uppercase", (uppercaseBrandHits (chars "Innerface INNERFACE innerface")).length == 2),
    ("uppercase InnerFace", (uppercaseBrandHits (chars "InnerFace")).length == 1),
    ("uppercase env name", (uppercaseBrandHits (chars "`INNERFACE_DESIGN_DIR` INNERFACE") true).length == 1 &&
      (uppercaseBrandHits (chars "`INNERFACE_DESIGN_DIR`")).length == 1),
    ("uppercase italic", (uppercaseBrandHits (chars "_INNERFACE_ と INNERFACE_x") true).length == 2 &&
      (uppercaseBrandHits (chars "INNERFACE_DESIGN_DIR INNERFACE_2") true).length == 0),
    ("code spans", inlineCodeSpans (chars "a `b` c ``d`e`` \\`f` `g") == [(3, 4), (10, 13), (20, 21)]),
    ("copy candidate", copyCandidate "x SEAMLESS" && copyCandidate "業界初" && !copyCandidate "nonseamless 業界" &&
      !copyCandidate "innerface は本音を伝える"),
    ("oklab anchors", toOklabE6 ⟨0, 0, 0⟩ == ⟨0, 0, 0⟩ && toOklabE6 ⟨255, 255, 255⟩ == ⟨1000000, 0, 0⟩),
    ("oklab primaries", toOklabE6 ⟨17, 72, 200⟩ == ⟨459581, -24531, -204568⟩ && toOklabE6 ⟨15, 115, 86⟩ == ⟨494978, -94722, 21834⟩),
    ("oklab float", oklabMaxErrE9 16 < 3000),
    ("focus ok", focusRingOk " outline: 2px solid var(--if-focus-ring); outline-offset: 2px; " && focusRingOk "outline: none;"),
    ("focus bad", !focusRingOk " outline: 2px solid red; "),
    ("focus blocks", (focusVisibleBlocks (chars ".a:focus-visible, .b:focus-visible { x } .c:focus-visible { y }")).length == 2),
    ("flip", (logoFlipHits (chars "scaleY( -1 ) scale(1,-1) rotate(180deg) scale(10, -1)")).length == 3),
    ("radius defs", (radiusDefinitionHits (chars "--if-radius-none: 0px; --if-c-x-radius-y: 4px; --if-space-1: 8px;")).length == 1),
    ("ascii ci", hasAsciiCI "x DoSiS-latin" "dosis" && !hasAsciiCI "dos is ドシス" "dosis" && hasAsciiCI "dosis" "dosis"),
    ("decimals", parseDecE4 "-0.015" == some (-150) && parseDecE4 "0.9375" == some 9375 && parseDecE4 "0.12345" == none),
    ("clamp", (parseClamp "md" "clamp(1rem, 0.83rem + 0.74vw, 1.5rem)").map (fun c => (c.minRemE4, c.interceptRemE4, c.slopeVwE4, c.maxRemE4)) == some (10000, 8300, 7400, 15000)),
    ("rgba", parseRgba "rgba(17, 72, 200, 0.09)" == some (⟨17, 72, 200⟩, 900)),
    ("reduce", reducedAll1ms "@media (prefers-reduced-motion: reduce) {\n  :root {\n --if-motion-duration-short: 1ms; --if-motion-duration-moderate: 1ms; --if-motion-duration-long: 1ms; --if-motion-duration-very-long: 1ms; }\n}") ]
  for (name, pass) in checks do
    unless pass do
      IO.eprintln s!"  SELF-TEST FAILED: {name}"
      ok := false
  return ok

/-! ## 出力 -/

def report (a : TokensArtifact) : Json :=
  Json.mkObj [
    ("name", toJson a.name),
    ("valid", toJson (evalTokensValid a)),
    ("failedAxioms", toJson (failedTokensAxioms a))]

def summary (a : TokensArtifact) : String :=
  let f := failedTokensAxioms a
  if f.isEmpty then s!"[PASS] {a.name}: 全 36 公理(コントラスト・Fluid・トラッキング・角丸とモーション・反スロップ・OKLab 知覚色差)を満たす"
  else s!"[REJECT] {a.name}: {", ".intercalate f}"

/-- 判定し、標準出力に JSON 1 行、標準エラーに要約を出す。合格なら true。 -/
def check (a : TokensArtifact) : IO Bool := do
  IO.println (report a).compress
  IO.eprintln (summary a)
  return evalTokensValid a

def demo : IO Bool := do
  let cases : List (TokensArtifact × List String) := [
    (canonicalWitness, []),
    (lowContrastTrap, ["contrast.allPairsMeetLevel"]),
    (aiTagLowContrastTrap, ["contrast.aiTagCompositedAA"]),
    (fluidRatioTrap, ["fluid.wcagZoom200Ratio"]),
    (kanjiCrushTrackingTrap, ["tracking.jaKanjiFloor"]),
    (nonMonotoneTrackingTrap, ["tracking.jaMonotone"]),
    (fourthRadiusTrap, ["radius.exactThreeValues"]),
    (unreducedMotionTrap, ["motion.reducedMotion1ms"]),
    (slopTransitionAllTrap, ["slop.noTransitionAll"]),
    (uppercaseBrandTrap, ["slop.noUppercaseBrand"]),
    (badFocusRingTrap, ["slop.focusVisibleUsesToken"]),
    (layerAccentCollisionTrap, ["oklab.allCrossLayerAccentsSeparated"]),
    (lowOklabDeltaLTrap, ["oklab.surfaceInkDeltaL"]),
    (buzzwordCopyTrap, ["slop.noBuzzwordsOrForbiddenCopy"])]
  let mut ok := true
  for (a, expectFailed) in cases do
    let valid ← check a
    let pass := valid == expectFailed.isEmpty && failedTokensAxioms a == expectFailed
    unless pass do
      IO.eprintln s!"  ASSERTION FAILED: {a.name} expected {expectFailed}"
    ok := ok && pass
  let st ← selfTest
  IO.eprintln (if st then
      s!"self-test: 走査規則 {slopCorpus.length} 例・コピー走査 {copyCorpus.length} 例・補助 19 項目が期待どおり(OKLab の最大誤差 {oklabMaxErrE9 16} × 10^-9、4096 色)"
    else "self-test: FAILED")
  IO.eprintln (if ok && st then "demo: all assertions passed" else "demo: FAILED")
  return ok && st

def usage : String := "usage: check-tokens --demo | --json <artifact.json> | --repo <dir> [--out <artifact.json>]"

def runRepo (dir : String) (out : Option String) : IO UInt32 := do
  match ← (scanRepo dir).toBaseIO with
  | .error e => IO.eprintln s!"scan error: {e}"; return 2
  | .ok (a, findings) =>
    for f in findings do IO.eprintln f
    if let some o := out then IO.FS.writeFile o ((toJson a).pretty ++ "\n")
    return if ← check a then 0 else 1

def main (args : List String) : IO UInt32 := do
  match args with
  | ["--demo"] => return if ← demo then 0 else 1
  | ["--json", path] =>
    let raw ← match ← (IO.FS.readFile path).toBaseIO with
      | .ok s => pure s
      | .error e => IO.eprintln s!"cannot read {path}: {e}"; return 2
    match Json.parse raw >>= fromJson? (α := TokensArtifact) with
    | .error e => IO.eprintln s!"invalid artifact JSON: {e}"; return 2
    | .ok a => return if ← check a then 0 else 1
  | ["--repo", dir] => runRepo dir none
  | ["--repo", dir, "--out", o] => runRepo dir (some o)
  | _ => IO.eprintln usage; return 2
