import { useId, useRef, useState, type KeyboardEvent } from "react";

export type DisclosureOption<V extends string = string> = { value: V; label: string; note?: string };

type Props<V extends string> = {
  options: readonly DisclosureOption<V>[];
  value?: V;
  defaultValue?: V;
  onValueChange?: (v: V) => void;
  "aria-label": string;
};

/** 3 段階開示境界。選択面は複製レイヤーを clip-path: inset() で切り出して白↔墨を反転し、補足文は即時に切り替える */
export function DisclosureSegmented<V extends string>({ options, value, defaultValue, onValueChange, ...aria }: Props<V>) {
  const [inner, setInner] = useState<V | undefined>(defaultValue ?? options[0]?.value);
  const current = value ?? inner;
  const idx = Math.max(0, options.findIndex((o) => o.value === current));
  const n = options.length;
  const noteId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (i: number, focus = false) => {
    const v = options[i]?.value;
    if (v === undefined) return;
    if (value === undefined) setInner(v);
    onValueChange?.(v);
    if (focus) refs.current[i]?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); select((idx + step + n) % n, true); }
  };
  const clip = `inset(0 ${((n - 1 - idx) * 100) / n}% 0 ${(idx * 100) / n}% round var(--if-radius-control))`;
  // 列は中身の幅によらず等分にする(clip-path の等分と合わせる)
  const cols = `repeat(${n}, minmax(0, 1fr))`;

  return (
    <div className="if-seg">
      <div className="if-seg__track">
        <div className="if-seg__row" style={{ gridTemplateColumns: cols }} role="radiogroup" {...aria} aria-describedby={noteId} onKeyDown={onKeyDown}>
          {options.map((o, i) => (
            <button
              key={o.value}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="radio"
              aria-checked={i === idx}
              tabIndex={i === idx ? 0 : -1}
              className="if-seg__opt"
              onClick={() => select(i)}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="if-seg__row if-seg__active" style={{ gridTemplateColumns: cols, clipPath: clip }} aria-hidden="true">
          {options.map((o) => <span key={o.value} className="if-seg__label">{o.label}</span>)}
        </div>
      </div>
      <p id={noteId} className="if-seg__note" aria-live="polite">{options[idx]?.note}</p>
    </div>
  );
}
