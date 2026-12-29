import * as RTabs from "@radix-ui/react-tabs";
import { motion as m, MotionConfig } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { motion } from "../../dist/motion-tokens.ts";

export type TabItem = { value: string; label: string; content: ReactNode };

/** 1 行表示のタブ。下線は Motion の layoutId で移動する */
export function Tabs({ items, defaultValue, "aria-label": label }: { items: readonly TabItem[]; defaultValue?: string; "aria-label": string }) {
  const [value, setValue] = useState(defaultValue ?? items[0]?.value ?? "");
  const layoutId = useId();
  return (
    <MotionConfig reducedMotion="user">
      <RTabs.Root value={value} onValueChange={setValue} className="if-tabs">
        <RTabs.List className="if-tabs__list" aria-label={label}>
          {items.map((it) => (
            <RTabs.Trigger key={it.value} value={it.value} className="if-tabs__trigger">
              {it.label}
              {it.value === value && <m.span layoutId={layoutId} className="if-tabs__underline" transition={{ type: "spring", ...motion.spring.tab }} />}
            </RTabs.Trigger>
          ))}
        </RTabs.List>
        {items.map((it) => (
          <RTabs.Content key={it.value} value={it.value} className="if-tabs__content">{it.content}</RTabs.Content>
        ))}
      </RTabs.Root>
    </MotionConfig>
  );
}
