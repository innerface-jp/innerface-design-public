import logotypo from "../../assets/logotypo.svg?url";
import { BrandLockup, type BrandLockupProps } from "./BrandMark.tsx";

/** 公式マーク(logotypo.svg)とワードマーク。barrel から出さず、使うときだけ "@innerface/design-system/brand-mark-original" で読む(読み込んだだけで SVG が出力されるため) */
export function BrandMarkOriginal(props: BrandLockupProps) {
  return (
    <BrandLockup
      {...props}
      symbol={
        // logotypo.svg(公式パック v4 の縦組み・層 B、934×668)のシンボルのインク x=269..665・y=0..414(V2_br_bold)を切り出す。正方形の枠には contain で収まる
        <svg className="if-brand__symbol" data-variant="original" viewBox="269 0 396 414" aria-hidden="true">
          <image href={logotypo} width="934" height="668" />
        </svg>
      }
    />
  );
}
