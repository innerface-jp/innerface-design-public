import { useEffect, useRef, useState } from "react";
import { motion } from "../../dist/motion-tokens.ts";
import { Button } from "./Button.tsx";

/**
 * 2 段階確認の状態: press() の 1 回目で確認待ち → 400ms は連打を無視 → 5 秒以内の 2 回目で onConfirm。
 * 時間切れか reset() で戻る。戻る直前に beforeReset を呼ぶ(フォーカスを移すため)
 */
export function useTwoStep(onConfirm: () => void, beforeReset?: () => void) {
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reset = () => { clearTimeout(timer.current); beforeReset?.(); setArmed(false); };
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    if (!armed) {
      armedAt.current = performance.now();
      setArmed(true);
      timer.current = setTimeout(reset, motion.duration.confirmWindow);
      return;
    }
    if (performance.now() - armedAt.current < motion.duration.confirmGuard) return;
    reset();
    onConfirm();
  };
  return { armed, press, reset };
}

type Props = {
  label: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  shape?: "control" | "pill";
};

/** 2 段階クリック。キーの押しっぱなし(リピート)では進めない。キャンセルボタンが消えるときはフォーカスを主ボタンへ戻す */
export function ConfirmDangerButton({ label, confirmLabel = "もう一度押して確定", cancelLabel = "キャンセル", onConfirm, shape = "control" }: Props) {
  const main = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const { armed, press, reset } = useTwoStep(onConfirm, () => {
    if (document.activeElement === cancel.current) main.current?.focus();
  });

  return (
    <span className="if-confirm">
      <Button
        ref={main}
        variant="danger"
        shape={shape}
        data-armed={armed || undefined}
        onClick={press}
        // Enter / Space の押しっぱなしで 2 回目が届かないようにする(Tab などのリピートは止めない)
        onKeyDown={(e) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }}
        aria-live="polite"
      >
        {armed ? confirmLabel : label}
      </Button>
      {armed && <Button ref={cancel} variant="ghost" shape={shape} onClick={reset}>{cancelLabel}</Button>}
    </span>
  );
}
