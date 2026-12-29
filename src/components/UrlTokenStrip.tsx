import { useEffect, useRef, useState } from "react";
import { Button } from "./Button.tsx";

type Props = { url: string; param?: string; copyLabel?: string; copiedLabel?: string };

/** 箱なし・上下 1px 罫線の URL 読み取り面。&t=… の追加トークン断片だけを淡く強調する */
export function UrlTokenStrip({ url, param = "t", copyLabel = "コピー", copiedLabel = "コピーしました" }: Props) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const m = url.match(new RegExp(`([&?]${param}=[^&#]*)`));
  const token = m?.[1];
  const [head, tail] = m && token ? [url.slice(0, m.index), url.slice(m.index! + token.length)] : [url, ""];

  const copy = async () => {
    // クリップボードが使えない・拒否されたときは表示を変えない
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="if-url">
      <code className="if-url__text">
        {head}
        {token && <mark className="if-url__token">{token}</mark>}
        {tail}
      </code>
      <Button variant="outline" shape="pill" size="sm" onClick={copy} aria-live="polite">{copied ? copiedLabel : copyLabel}</Button>
    </div>
  );
}
