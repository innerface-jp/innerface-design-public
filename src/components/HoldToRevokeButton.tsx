import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { motion } from "../../dist/motion-tokens.ts";
import { buttonClass } from "./Button.tsx";
import { useTwoStep } from "./ConfirmDangerButton.tsx";

type Props = {
  children: ReactNode;
  holdingLabel?: ReactNode;
  /** 単独の click(支援技術の「実行」など)で確認待ちになったときの表示 */
  confirmLabel?: ReactNode;
  onRevoke: () => void;
  shape?: "control" | "pill";
};

// 押下(ポインタ・Space / Enter)を離してから、この時間内に届いた click は押下に続くものとして無視する
const PRESS_CLICK_GAP = 100;

/**
 * 長押しで即時失効: 押下 1.4s linear で進行、途中で離すか外へ出ると 180ms ease-out で戻る。判定は JS タイマーで行う。
 * 押下を経ない click(スクリーンリーダーや音声操作の「実行」)は、ConfirmDangerButton と同じ 2 段階確認で失効する。
 */
export function HoldToRevokeButton({ children, holdingLabel = children, confirmLabel = "もう一度押して確定", onRevoke, shape = "control" }: Props) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // 押下中は Infinity、離したらその時刻。click がこれに続くものかを見分ける
  const pressEnd = useRef(-Infinity);
  const descId = useId();
  const { armed, press, reset } = useTwoStep(onRevoke);
  useEffect(() => () => clearTimeout(timer.current), []);

  const start = () => {
    pressEnd.current = Infinity;
    if (holding) return;
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); reset(); onRevoke(); }, motion.duration.hold);
  };
  const cancel = () => {
    if (pressEnd.current === Infinity) pressEnd.current = performance.now();
    clearTimeout(timer.current);
    setHolding(false);
  };
  // 離した時刻は必ず取り直す(外へ出て戻ってから離した場合も、続く click を押下の続きとして無視する)
  const release = () => { cancel(); pressEnd.current = performance.now(); };
  const isKey = (k: string) => k === " " || k === "Enter";

  return (
    <>
      <button
        type="button"
        className={buttonClass({ shape }, "if-hold")}
        data-holding={holding || undefined}
        data-armed={armed || undefined}
        aria-describedby={descId}
        aria-live="polite"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          // タッチはブラウザが指の触れた要素(子のアイコンなど)を暗黙にキャプチャし、指が外へ出ても pointerleave が届かない。
          // 外して外への離脱で止める。合成イベント等でキャプチャ未保持の場合の例外は無視する
          try { (e.target as Element)?.releasePointerCapture?.(e.pointerId); } catch { /* 無視 */ }
          try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch { /* 無視 */ }
          start();
        }}
        onPointerUp={release}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onKeyDown={(e) => { if (isKey(e.key)) { e.preventDefault(); if (!e.repeat) start(); } }}
        onKeyUp={(e) => { if (isKey(e.key)) release(); }}
        onBlur={cancel}
        onClick={(e) => { if (e.timeStamp - pressEnd.current >= PRESS_CLICK_GAP) press(); }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {armed ? confirmLabel : children}
        <span className="if-hold__fill" aria-hidden="true">{armed ? confirmLabel : holdingLabel}</span>
      </button>
      <span id={descId} className="if-visually-hidden">
        {`${motion.duration.hold / 1000} 秒長押しで失効します。クリック操作の場合は 2 回押すと確定します。`}
      </span>
    </>
  );
}
