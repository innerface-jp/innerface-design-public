import { useId, useState, type ReactNode } from "react";

export type ListStatus = "live" | "pending" | "revoked" | "off";
export type HairlineItem = {
  id: string;
  title: ReactNode;
  sub?: ReactNode;
  status?: ListStatus;
  statusLabel?: string;
  highlight?: boolean;
  detail?: ReactNode;
  actions?: ReactNode;
};

export function StatusLabel({ status, children }: { status: ListStatus; children: ReactNode }) {
  return (
    <span className="if-status" data-status={status}>
      <span className="if-status__dot" aria-hidden="true" />
      {children}
    </span>
  );
}

/** 角丸 0・左端 0 揃えのヘアライン一覧。注目行だけ ::before で極淡ティントを敷き、detail があれば行をアコーディオンにする */
export function HairlineList({ items, "aria-label": label }: { items: readonly HairlineItem[]; "aria-label"?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  // 同じ id の行を持つ一覧が 1 ページに複数あっても、詳細パネルの id が重ならないようにする
  const prefix = useId();
  return (
    <ul className="if-list" aria-label={label}>
      {items.map((it) => {
        const expanded = open === it.id;
        const panelId = `${prefix}-${it.id}`;
        const title = (
          <>
            <div className="if-list__title">{it.title}</div>
            {it.sub && <div className="if-list__sub">{it.sub}</div>}
          </>
        );
        return (
          <li key={it.id} className="if-list__item" data-highlight={it.highlight || undefined} data-expanded={expanded || undefined}>
            <div className="if-list__row">
              {it.detail ? (
                <button type="button" className="if-list__title-btn" aria-expanded={expanded} aria-controls={panelId} onClick={() => setOpen(expanded ? null : it.id)}>
                  {title}
                </button>
              ) : <div>{title}</div>}
              {it.status ? <StatusLabel status={it.status}>{it.statusLabel}</StatusLabel> : <span />}
              {it.actions ?? <span />}
            </div>
            {it.detail && (
              <div className="if-list__detail" id={panelId}>
                <div className="if-list__detail-inner" inert={!expanded}>
                  <div className="if-list__detail-body">{it.detail}</div>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
