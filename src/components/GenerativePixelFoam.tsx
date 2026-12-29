import { useEffect, useRef } from "react";
import { motion } from "../../dist/motion-tokens.ts";
import { CELL, UPSCALE, grainTile, paint, rgbOf } from "../foam/pixel-foam-core.js";

type Props = { layer?: "a" | "b"; tone?: "twotone" | "binary"; className?: string };

/**
 * LP 用の生成的ドット泡網目。iOS Safari / WebKit で止まらないよう backdrop-filter を使わず、
 * 空気グラデ(z0)→ 4 倍ニアレスト拡大した canvas に blur(4px)(z1)→ 白ベール(z2)→ 粒状タイル(z3)の 4 層で合成する。
 * 8px 格子・約 20fps。prefers-reduced-motion: reduce では初期フレームで止める。画面外では描かない。
 */
export function GenerativePixelFoam({ layer, tone = "twotone", className }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current!, canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const low = document.createElement("canvas"), lctx = low.getContext("2d")!;
    grainRef.current!.style.backgroundImage = `url(${grainTile()})`;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let t = 1.8, last = 0, raf = 0, visible = true;
    // 色は effect の開始時(layer / tone が変わったとき)に 1 回だけ読む。毎フレームのスタイル再計算を避ける
    const css = getComputedStyle(stage);
    const main = rgbOf(css.getPropertyValue("--if-foam-main")), light = rgbOf(css.getPropertyValue("--if-foam-light"));
    let img: ImageData | null = null;

    const draw = () => {
      const gw = Math.max(44, Math.round(stage.clientWidth / CELL)), gh = Math.max(28, Math.round(stage.clientHeight / CELL));
      if (low.width !== gw || low.height !== gh) { low.width = gw; low.height = gh; }
      if (canvas.width !== gw * UPSCALE || canvas.height !== gh * UPSCALE) { canvas.width = gw * UPSCALE; canvas.height = gh * UPSCALE; }
      // ImageData は寸法が変わったときだけ作り直し、ふだんは 0 で埋めて使い回す
      if (!img || img.width !== gw || img.height !== gh) img = lctx.createImageData(gw, gh);
      else img.data.fill(0);
      paint(img, t, main, light, tone === "twotone");
      lctx.putImageData(img, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low, 0, 0, canvas.width, canvas.height);
    };
    const tick = (ts: number) => {
      if (ts - last >= motion.duration.foamFrame) {
        t += Math.min(0.1, (ts - (last || ts)) / 1000);
        last = ts;
        draw();
      }
      raf = requestAnimationFrame(tick);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (visible && !reduce.matches) raf = requestAnimationFrame(tick);
    };
    const ro = new ResizeObserver(draw);
    const io = new IntersectionObserver((es) => { visible = es.at(-1)?.isIntersecting ?? visible; run(); });
    ro.observe(stage);
    io.observe(stage);
    reduce.addEventListener("change", run);
    draw();
    run();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); reduce.removeEventListener("change", run); };
  }, [layer, tone]);

  return (
    <div ref={stageRef} className={["if-foam", className].filter(Boolean).join(" ")} data-if-layer={layer} aria-hidden="true">
      <div className="if-foam__air" />
      <canvas ref={canvasRef} className="if-foam__canvas" />
      <div className="if-foam__veil" />
      <div ref={grainRef} className="if-foam__grain" />
    </div>
  );
}
