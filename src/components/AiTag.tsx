import type { ComponentProps } from "react";

export type AiTagProps = ComponentProps<"span"> & {
  /** 表示する文言。AI 言い換え / AI 補足 / AI 参照 など */
  label?: string;
  size?: "sm" | "md";
  /** 16×16 のピクセル AI スパーク(brand/icons/auto-detect-on.svg と同じ形) */
  showIcon?: boolean;
};

const SPARK = "M7 1h1v1h-1zM12 1h2v1h-2zM6 2h3v1h-3zM12 2h2v1h-2zM6 3h3v1h-3zM5 4h5v1h-5zM3 5h9v1h-9zM1 6h13v1h-13zM2 7h13v1h-13zM3 8h9v1h-9zM5 9h5v1h-5zM6 10h3v1h-3zM6 11h3v1h-3zM7 12h1v1h-1z";

/** 公式 AI-Tag。本人の言葉と、AI が言い換え・補足・参照した文を見分けるために付ける。色は層(.if-layer-a / .if-layer-b)に従う */
export function AiTag({ label = "AI 言い換え", size = "sm", showIcon = true, className, children, ...rest }: AiTagProps) {
  return (
    <span {...rest} className={["if-ai-tag", `if-ai-tag--${size}`, className].filter(Boolean).join(" ")}>
      {showIcon && (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
          <path d={SPARK} />
        </svg>
      )}
      <span>{children ?? label}</span>
    </span>
  );
}
