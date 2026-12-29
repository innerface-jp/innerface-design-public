import { useEffect, useRef } from "react";

/** システム UI 用の極薄スポット滲み。ポインタへゆっくり追従し、動かすのは transform だけ(blur の再計算なし) */
export function AmbientBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [a, b] = Array.from(ref.current!.children) as HTMLElement[];
    if (!a || !b) return;
    let tx = innerWidth * 0.85, ty = innerHeight * 0.1, x = tx, y = ty, raf = 0;
    const place = () => {
      a.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      b.style.transform = `translate3d(${innerWidth - x * 0.6}px, ${innerHeight - y * 0.6}px, 0)`;
    };
    place();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const step = () => {
      x += (tx - x) * 0.04;
      y += (ty - y) * 0.04;
      place();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(step);
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => { removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div ref={ref} className="if-ambient" aria-hidden="true">
      <span className="if-ambient__spot" />
      <span className="if-ambient__spot" />
    </div>
  );
}
