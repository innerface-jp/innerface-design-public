import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { motion } from "../../dist/motion-tokens.ts";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; children?: ReactNode };

// 上方向へ引いたときの抵抗(ラバーバンド)
const rubberband = (over: number, dim = 240, c = 0.55) => (over * dim * c) / (dim + c * over);

/**
 * Radix Dialog ベースのボトムシート。開いている間と閉じアニメ中だけマウントする
 * (forceMount のままだと閉じていても周囲が aria-hidden になるため)。閉じアニメ中は visibility を遅延で hidden にする。
 * ハンドルは 1:1 で追従し、上端はラバーバンド、下へのフリック速度か 30% 以上の移動で閉じる。
 */
export function BottomSheet({ open, onOpenChange, title, description, children }: Props) {
  const [mounted, setMounted] = useState(open);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y0: number; y: number; t: number; v: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  // 開いた元(閉じたらここへフォーカスを戻す)。Dialog は mounted を経て 1 レンダー後に開くので、この時点のフォーカスはまだ元にある
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      if (!mounted) opener.current = document.activeElement as HTMLElement | null;
      return setMounted(true);
    }
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setMounted(false), reduce ? 0 : motion.duration.sheet);
    return () => clearTimeout(t);
  }, [open]);

  const setY = (y: number) => panel.current?.style.setProperty("--if-sheet-y", `${y}px`);

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, moved: false };
    panel.current?.setAttribute("data-dragging", "");
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    const dt = Math.max(1, e.timeStamp - d.t);
    d.v = (e.clientY - d.y) / dt;
    d.y = e.clientY;
    d.t = e.timeStamp;
    const dy = e.clientY - d.y0;
    if (Math.abs(dy) > 4) d.moved = true;
    setY(dy >= 0 ? dy : -rubberband(-dy));
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    // 止めてから離したときは、止める前の速度を使わない
    if (e.timeStamp - d.t >= 100) d.v = 0;
    drag.current = null;
    dragged.current = d.moved;
    panel.current?.removeAttribute("data-dragging");
    const dy = d.y - d.y0;
    const h = panel.current?.offsetHeight ?? 1;
    if (d.moved && (d.v > 0.5 || dy > h * 0.3)) onOpenChange(false);
    else setY(0);
  };

  return (
    <Dialog.Root open={mounted} onOpenChange={(o) => { if (!o) onOpenChange(false); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="if-sheet-scrim" data-open={open || undefined} />
        <Dialog.Content
          ref={panel}
          className="if-sheet"
          data-open={open || undefined}
          {...(description ? {} : { "aria-describedby": undefined })}
          // Dialog.Trigger を使わないので、Radix の既定では戻り先がない。開いた元へ戻す
          onCloseAutoFocus={(e) => { e.preventDefault(); opener.current?.focus(); }}
        >
          <button
            type="button"
            className="if-sheet__handle"
            aria-label="閉じる"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={() => { if (!dragged.current) onOpenChange(false); dragged.current = false; }}
          />
          <div className="if-sheet__inner">
            <Dialog.Title className="if-sheet__title">{title}</Dialog.Title>
            {description && <Dialog.Description className="if-sheet__desc">{description}</Dialog.Description>}
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
