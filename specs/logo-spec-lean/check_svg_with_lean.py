#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["cairosvg", "pillow"]
# ///
"""SVG を描画して縦横比・面密度を実測し、Lean の check-logo で仕様判定する。

  uv run check_svg_with_lean.py logo.svg --reading distinctSymbolic --tone warmTech \
      --meaning "..." --grounded --monochrome --grain-ok --harmonizes \
      --animatable --two-layer --pixelizable --min-legible-px 16 --blind-test

測れない項目(Bool フラグ)は既定で false、--min-legible-px は既定で 9999(未申告は不合格)。
終了コードは check-logo と同じ(0 = 合格、1 = 不合格、2 = 入力エラー)。
"""
import argparse
import io
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = str(Path(__file__).resolve().parent)
CHECK_LOGO = os.path.join(HERE, ".lake", "build", "bin", "check-logo")
# 外部の render_png.py / svg_audit.py を併用する場合のみ LOGO_SKILL_SCRIPTS でディレクトリを指定する
SKILL_SCRIPTS = os.environ.get("LOGO_SKILL_SCRIPTS", "")
RENDER_PX = 1024  # 長辺の描画解像度


def render_rgba(svg_path):
    """SVG を長辺 RENDER_PX の RGBA 画像にする。cairosvg が無ければ render_png.py に任せる。"""
    from PIL import Image
    try:
        import cairosvg
        png = cairosvg.svg2png(url=svg_path)
        w, h = Image.open(io.BytesIO(png)).size
        png = cairosvg.svg2png(url=svg_path, scale=RENDER_PX / max(w, h))
        return Image.open(io.BytesIO(png)).convert("RGBA")
    except ImportError:
        if not SKILL_SCRIPTS:
            sys.exit("cairosvg が見つかりません。cairosvg を導入するか LOGO_SKILL_SCRIPTS を指定してください")
        out = os.path.join(HERE, "runs", "render.png")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        subprocess.run([sys.executable, os.path.join(SKILL_SCRIPTS, "render_png.py"), svg_path,
                        "-o", out, "--size", str(RENDER_PX), "--padding", "0"], check=True)
        return Image.open(out).convert("RGBA")


def measure(svg_path):
    """不透明画素(alpha >= 128)の外接矩形から aspectRatioPct(切り捨て)と areaDensityPct を返す。"""
    ink = render_rgba(svg_path).getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    box = ink.getbbox()
    if box is None:
        sys.exit("SVG を描画したが不透明な画素がない")
    ink = ink.crop(box)
    w, h = ink.size
    filled = ink.histogram()[255]
    return {"bboxPx": [w, h], "aspectRatioPct": w * 100 // h,
            "areaDensityPct": round(filled * 100 / (w * h))}


def audit(svg_path, script):
    if not script or not os.path.exists(script):
        return None
    r = subprocess.run([sys.executable, script, svg_path, "--json"], capture_output=True, text=True)
    try:
        return json.loads(r.stdout)
    except json.JSONDecodeError:
        return {"error": r.stderr.strip() or "svg_audit の出力を読めない"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("svg")
    ap.add_argument("--name")
    ap.add_argument("--meaning", default="", help="1 フレーズの意味")
    ap.add_argument("--grounded", action="store_true", help="意味がブランドの核に直接根ざす")
    ap.add_argument("--blind-test", action="store_true", help="ブラインドテスト通過")
    ap.add_argument("--min-legible-px", type=int, default=9999)
    ap.add_argument("--grain-ok", action="store_true", help="2 層の粒状グラデが濁らず映える")
    ap.add_argument("--monochrome", action="store_true", help="単色(墨・白抜き)で成立する")
    ap.add_argument("--wordmark-text", default="innerface")
    ap.add_argument("--wordmark-family", default="roundedWarmSans",
                    choices=["geometricSans", "humanistSans", "roundedWarmSans", "modernSerif", "customHybrid"])
    ap.add_argument("--palette-style", default="warmTech", choices=["warmTech", "artisanCafe", "neutralMono"])
    ap.add_argument("--harmonizes", action="store_true", help="ワードマークとシンボルが 1 つの世界観になる")
    ap.add_argument("--animatable", action="store_true", help="意味から動かせる")
    ap.add_argument("--two-layer", action="store_true", help="層 B / 層 A に展開できる")
    ap.add_argument("--pixelizable", action="store_true")
    ap.add_argument("--reading", required=True,
                    choices=["distinctSymbolic", "digitEightOrGourd", "letterLike_i", "genericStar",
                             "overlappingCircles", "speechBubble", "genericCloud", "monogramCircle",
                             "roundedSquareBox", "rotationalPetal", "wifiArcs", "splitBean"])
    ap.add_argument("--track", choices=["conceptualNonMotif", "singleMotif", "multiMotifCombo"],
                    help="探索トラック(省略時は check-logo が有機モチーフ数 0/1/2 以上から補う)")
    ap.add_argument("--tone", required=True,
                    choices=["warmTech", "artisanCafe", "medicalWelfare", "coldIndustrial", "childishPop"])
    ap.add_argument("--ingredient", action="append", default=[],
                    help="任意素材(繰り返し可)。列挙にない名前は custom として渡す")
    ap.add_argument("--audit-script", default=os.path.join(SKILL_SCRIPTS, "svg_audit.py") if SKILL_SCRIPTS else "",
                    help="svg_audit.py のパス(空文字で省略)")
    ap.add_argument("--out", help="候補 JSON の書き出し先(既定: runs/<名前>.candidate.json)")
    a = ap.parse_args()

    m = measure(a.svg)
    name = a.name or os.path.splitext(os.path.basename(a.svg))[0]
    known = {"bubble", "soapMembrane", "cloud", "flameSway", "buffer", "boundary",
             "architecturalMinimal", "organicAlive", "grainGradient"}
    candidate = {
        "name": name,
        "meaning": {"onePhraseMeaning": a.meaning, "directlyGroundedInCore": a.grounded,
                    "blindTestPassed": a.blind_test},
        "aspectRatioPct": m["aspectRatioPct"],
        "minLegiblePx": a.min_legible_px,
        "areaDensityPct": m["areaDensityPct"],
        "supportsGrainGradientWithoutMud": a.grain_ok,
        "worksInMonochrome": a.monochrome,
        "wordmark": {"text": a.wordmark_text, "family": a.wordmark_family,
                     "harmonizesWithSymbol": a.harmonizes, "paletteStyle": a.palette_style},
        "animatableFromMeaning": a.animatable,
        "twoLayerMapping": {"layerB": "emerald×rose", "layerA": "cobalt×sunflower"} if a.two_layer else None,
        "pixelizable": a.pixelizable,
        "reading": a.reading,
        "tone": a.tone,
        "ingredients": [i if i in known else {"custom": {"label": i}} for i in a.ingredient],
    }
    if a.track:
        candidate["track"] = a.track
    out = a.out or os.path.join(HERE, "runs", f"{name}.candidate.json")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        json.dump(candidate, fh, ensure_ascii=False, indent=2)

    print(f"measured: bbox={m['bboxPx'][0]}x{m['bboxPx'][1]}px "
          f"aspectRatioPct={m['aspectRatioPct']} areaDensityPct={m['areaDensityPct']}", file=sys.stderr)
    rep = audit(a.svg, a.audit_script)
    if rep is not None:
        print("svg_audit: " + json.dumps(rep, ensure_ascii=False)[:600], file=sys.stderr)
    if not os.path.exists(CHECK_LOGO):
        sys.exit(f"{CHECK_LOGO} がない。先に `lake build` を実行する")
    sys.exit(subprocess.run([CHECK_LOGO, "--json", out]).returncode)


if __name__ == "__main__":
    main()
