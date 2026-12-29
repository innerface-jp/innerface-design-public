import * as RPopover from "@radix-ui/react-popover";
import type { ReactNode } from "react";

type Props = { trigger: ReactNode; children: ReactNode; align?: "start" | "center" | "end"; side?: "top" | "bottom"; "aria-label"?: string };

/** トリガー側の transform-origin から scale(0.94) → 1 で開く(160ms / 閉じ 110ms) */
export function Popover({ trigger, children, align = "end", side = "bottom", "aria-label": label = "メニュー" }: Props) {
  return (
    <RPopover.Root>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content className="if-popover" aria-label={label} align={align} side={side} sideOffset={6} collisionPadding={8}>
          {children}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

export function PopoverItem({ children, danger, onSelect }: { children: ReactNode; danger?: boolean; onSelect?: () => void }) {
  return (
    <RPopover.Close className="if-popover__item" data-danger={danger || undefined} onClick={onSelect}>
      {children}
    </RPopover.Close>
  );
}
