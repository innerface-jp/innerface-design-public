import type { Preview } from "@storybook/react";
import "../src/styles/design-system.css";
import { Toaster, TooltipProvider } from "../src/index.ts";

const preview: Preview = {
  globalTypes: {
    layer: {
      description: "配色層(Portal 内のツールチップ等にも届くよう html に data-if-layer を付ける)",
      toolbar: {
        title: "Layer",
        icon: "paintbrush",
        items: [
          { value: "a", title: "層 A（プロトコル）" },
          { value: "b", title: "層 B（対話アプリ）" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { layer: "a" },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset.ifLayer = globals.layer === "b" ? "b" : "a";
      document.body.classList.add("if-root");
      return (
        <TooltipProvider>
          <Story />
          <Toaster />
        </TooltipProvider>
      );
    },
  ],
  parameters: { layout: "padded", backgrounds: { disable: true } },
};
export default preview;
