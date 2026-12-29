import type { Meta, StoryObj } from "@storybook/react";
import { Ban, Ellipsis, PenLine } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  BottomSheet, Button, ConfirmDangerButton, DisclosureSegmented, HairlineList, HoldToRevokeButton,
  Input, notify, Popover, PopoverItem, Switch, Tabs, Tooltip, UrlTokenStrip, type HairlineItem,
} from "../index.ts";

const meta: Meta = { title: "innerface/Components" };
export default meta;
type Story = StoryObj;

const STAGES = [
  { value: "none", label: "渡さない", note: "自分の端末だけに留めます。相手にも AI にも渡りません。" },
  { value: "ai", label: "AIにだけ渡す", note: "要約や相談に必要な範囲だけを、許可した AI へ渡します。" },
  { value: "all", label: "全部伝える", note: "同意した相手へ本文ごと届け、不要になればすぐ閉じられます。" },
] as const;

const rowActions = (
  <Popover trigger={<Button variant="ghost" size="sm" aria-label="操作"><Ellipsis /></Button>}>
    <PopoverItem><PenLine />開示先を変える</PopoverItem>
    <PopoverItem danger><Ban />失効させる</PopoverItem>
  </Popover>
);
const ITEMS: HairlineItem[] = [
  { id: "seminar", title: "ゼミ発表の補足", sub: "user:相手", status: "live", statusLabel: "共有中", highlight: true, detail: "相手が開くたびに本文を復号します。不要になれば失効できます。", actions: rowActions },
  { id: "summary", title: "相談用の要約", sub: "agent:相手", status: "pending", statusLabel: "保留", actions: rowActions },
  { id: "old", title: "前回の共有リンク", sub: "everyone", status: "revoked", statusLabel: "失効", actions: rowActions },
];

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section style={{ padding: "24px 0", borderTop: "1px solid var(--if-border)" }}>
    <h2 style={{ margin: "0 0 16px", fontSize: 15, fontWeight: 700 }}>{title}</h2>
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>{children}</div>
  </section>
);

function SheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>詳細を開く</Button>
      <BottomSheet open={open} onOpenChange={setOpen} title="ゼミ発表の補足" description="開示先と有効期限を確かめてから共有します。">
        <Button variant="primary" onClick={() => setOpen(false)}>閉じる</Button>
      </BottomSheet>
    </>
  );
}

export const ButtonStory: Story = {
  name: "Button",
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
      <Button>枠線</Button>
      <Button variant="primary">保存する</Button>
      <Button variant="danger">ログアウト</Button>
      <Button variant="ghost">キャンセル</Button>
      <Button variant="primary" shape="pill">ログイン</Button>
      <Button variant="outline" shape="pill" size="sm">コピー</Button>
      <Button disabled>無効</Button>
    </div>
  ),
};
export const ConfirmDanger: Story = { render: () => <ConfirmDangerButton label="リンクを失効" confirmLabel="もう一度押して失効" onConfirm={() => notify("リンクを失効しました", { error: true })} /> };
export const HoldToRevoke: Story = { render: () => <HoldToRevokeButton holdingLabel="押し続けて失効" onRevoke={() => notify("すぐに失効しました", { error: true })}>長押しで失効</HoldToRevokeButton> };
export const Disclosure: Story = { render: () => <DisclosureSegmented aria-label="開示の段階" options={STAGES} defaultValue="ai" /> };
export const List: Story = { render: () => <div style={{ maxWidth: 640 }}><HairlineList aria-label="共有中の記録" items={ITEMS} /></div> };
export const UrlStrip: Story = { render: () => <div style={{ maxWidth: 640 }}><UrlTokenStrip url="https://app.innerface.jp/r/7f3a9c?v=2&t=k9Xm2Qp" /></div> };
export const TabsStory: Story = {
  name: "Tabs",
  render: () => <Tabs aria-label="記録の表示" items={[{ value: "rec", label: "記録", content: "手元の記録です。" }, { value: "to", label: "開示先", content: "開いている相手と AI です。" }, { value: "log", label: "履歴", content: "開示と失効の履歴です。" }]} />,
};
export const TooltipStory: Story = {
  name: "Tooltip",
  render: () => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 48 }}>
      <Tooltip label="everyone" content="誰でも読めます" />
      <Tooltip label="user:相手" content="指定した相手だけが読めます" />
      <Tooltip label="agent:相手" content="指定した AI だけが読めます" />
    </div>
  ),
};
export const PopoverStory: Story = { name: "Popover", render: () => rowActions };
export const Sheet: Story = { render: () => <SheetDemo /> };
export const Toast: Story = { render: () => <Button variant="primary" onClick={() => notify("保存しました", { undo: () => notify("元に戻しました") })}>保存する</Button> };
export const Fields: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 16, maxWidth: 360 }}>
      <Input placeholder="相手の名前" aria-label="相手の名前" />
      <label style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 14 }}><Switch defaultChecked />AI への要約を許可</label>
    </div>
  ),
};

/** 全部品を 1 画面に並べた検証用ページ(Playwright の components-*.png に使う) */
export const AllComponents: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <main style={{ maxWidth: 880, margin: "0 auto", padding: "24px 24px 96px" }}>
      <Section title="ボタン">{ButtonStory.render!({}, {} as never)}</Section>
      <Section title="失効の操作">
        <ConfirmDangerButton label="リンクを失効" confirmLabel="もう一度押して失効" onConfirm={() => notify("リンクを失効しました", { error: true })} />
        <HoldToRevokeButton holdingLabel="押し続けて失効" onRevoke={() => notify("すぐに失効しました", { error: true })}>長押しで失効</HoldToRevokeButton>
      </Section>
      <Section title="開示の段階"><DisclosureSegmented aria-label="開示の段階" options={STAGES} defaultValue="ai" /></Section>
      <Section title="権限ラベル">
        <Tooltip label="everyone" content="誰でも読めます" />
        <Tooltip label="user:相手" content="指定した相手だけが読めます" />
        <Tooltip label="agent:相手" content="指定した AI だけが読めます" />
      </Section>
      <Section title="タブ"><div style={{ width: "100%" }}>{TabsStory.render!({}, {} as never)}</div></Section>
      <Section title="共有 URL"><div style={{ width: "100%" }}><UrlTokenStrip url="https://app.innerface.jp/r/7f3a9c?v=2&t=k9Xm2Qp" /></div></Section>
      <Section title="一覧"><div style={{ width: "100%" }}><HairlineList aria-label="共有中の記録" items={ITEMS} /></div></Section>
      <Section title="入力">{Fields.render!({}, {} as never)}</Section>
      <Section title="シートと通知"><SheetDemo />{Toast.render!({}, {} as never)}</Section>
    </main>
  ),
};
