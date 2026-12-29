import * as RTooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { motion } from "../../dist/motion-tokens.ts";

/** 初回は 300ms 待ち、続けて別のトリガーへ移ったときは待たずに開く */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return <RTooltip.Provider delayDuration={motion.duration.tooltipDelay} skipDelayDuration={motion.duration.tooltipDelay}>{children}</RTooltip.Provider>;
}

/** トリガーと吹き出しはどちらも 1 行固定(white-space: nowrap) */
export function Tooltip({ label, content, side = "top" }: { label: ReactNode; content: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RTooltip.Root>
      <RTooltip.Trigger className="if-tip-trigger" type="button">{label}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content className="if-tip" side={side} sideOffset={8} collisionPadding={8}>{content}</RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  );
}
