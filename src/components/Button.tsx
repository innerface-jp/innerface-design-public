import type { ComponentProps, ReactNode } from "react";

type Common = {
  variant?: "outline" | "primary" | "danger" | "ghost" | undefined;
  shape?: "control" | "pill" | undefined;
  size?: "md" | "sm" | undefined;
  children?: ReactNode;
};
export type ButtonProps =
  | (Common & ComponentProps<"button"> & { href?: undefined })
  | (Common & ComponentProps<"a"> & { href: string });

export const buttonClass = ({ variant = "outline", shape = "control", size = "md" }: Common, extra?: string) =>
  ["if-btn", `if-btn--${variant}`, `if-btn--${shape}`, size === "sm" && "if-btn--sm", extra].filter(Boolean).join(" ");

/** href があればリンク(<a>)、なければ <button> として描く */
export function Button({ variant, shape, size, className, ...rest }: ButtonProps) {
  const cls = buttonClass({ variant, shape, size }, className);
  if (rest.href !== undefined) return <a {...(rest as ComponentProps<"a">)} className={cls} />;
  const { type = "button", ...b } = rest as ComponentProps<"button">;
  return <button type={type} {...b} className={cls} />;
}
