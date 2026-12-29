import type { Meta, StoryObj } from "@storybook/react";
import { BrandMarkOriginal } from "../components/BrandMarkOriginal.tsx";
import { AmbientBackdrop, BrandMark, GenerativePixelFoam } from "../index.ts";

const meta: Meta = { title: "innerface/Brand" };
export default meta;
type Story = StoryObj;
const layerOf = (g: Record<string, unknown>) => (g.layer === "b" ? "b" : "a");

export const BrandMarks: Story = {
  render: (_, { globals }) => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 48 }}>
      <BrandMark lockup="horizontal" layer={layerOf(globals)} />
      <BrandMark lockup="stacked" size={144} layer={layerOf(globals)} />
      <BrandMark lockup="symbol" size={18} layer={layerOf(globals)} />
      <BrandMarkOriginal lockup="horizontal" />
      <BrandMarkOriginal lockup="stacked" size={144} />
    </div>
  ),
};

export const PixelFoam: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div style={{ position: "relative", height: 560 }}>
      <GenerativePixelFoam />
      <div style={{ position: "relative", padding: 48, fontSize: 32, fontWeight: 700 }}>言いにくいことの境界を、自分の手元に。</div>
    </div>
  ),
};

export const Ambient: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div style={{ minHeight: 480, padding: 48 }}>
      <AmbientBackdrop />
      <p style={{ position: "relative", margin: 0, fontSize: 15 }}>ポインタを動かすと、背後の滲みがゆっくり追ってきます。</p>
    </div>
  ),
};
