import type { CSSProperties, ReactNode } from "react";
import symbolmark from "../../assets/generated/symbolmark.png?url";
import symbolmarkA from "../../assets/generated/symbolmark-a.png?url";
import wordmark from "../../assets/generated/wordmark.png?url";
import logotypoYoko from "../../assets/generated/logotypo-yoko.png?url";
import logotypoYokoA from "../../assets/generated/logotypo-yoko-a.png?url";

export type BrandLockupProps = {
  lockup?: "horizontal" | "stacked" | "symbol";
  /** シンボルの一辺(px) */
  size?: number;
  label?: string;
  className?: string;
};

/** シンボルとワードマークの組み合わせ。横置きは公式の横置きロゴ(logotypo-yoko*.svg 由来の PNG)1 枚で描き、高さを size にそろえる。
 *  画像は実寸(横置き 957×200、ワードマーク 1167×224)を持たせ、読み込みの前後でレイアウトを動かさない。yoko は横置きの画像(既定は層 B) */
export function BrandLockup({ symbol, yoko = logotypoYoko, lockup = "horizontal", size = 40, label = "innerface", className }: BrandLockupProps & { symbol: ReactNode; yoko?: string }) {
  const style = { "--if-brand-size": `${size}px` } as CSSProperties;
  return (
    <span className={["if-brand", className].filter(Boolean).join(" ")} data-lockup={lockup} role="img" aria-label={label} style={style}>
      {lockup === "horizontal" ? (
        <img className="if-brand__yoko" src={yoko} alt="" width={957} height={200} />
      ) : (
        <>
          {symbol}
          {lockup === "stacked" && <img className="if-brand__word" src={wordmark} alt="" width={1167} height={224} />}
        </>
      )}
    </span>
  );
}

/** シンボル(400×400 PNG。正立の F01 を透明の余白で正方形の中央に置いたもの)とワードマーク。
 *  layer="b"(既定)は層 B(エメラルド×ローズ)、layer="a" は層 A(コバルト×サンフラワー)のシンボルと横置きを描く。形は両層とも同じで、上下反転しない。ワードマークは両層共通の主墨。
 *  公式マーク(logotypo.svg)は BrandMarkOriginal に分けている(LP に 409KB の SVG を入れないため) */
export function BrandMark({ layer = "b", size = 40, ...rest }: BrandLockupProps & { layer?: "a" | "b" }) {
  const a = layer === "a";
  return (
    <BrandLockup {...rest} size={size} yoko={a ? logotypoYokoA : logotypoYoko}
      symbol={<img className="if-brand__symbol" data-variant="symbol" src={a ? symbolmarkA : symbolmark} alt="" width={size} height={size} />} />
  );
}
