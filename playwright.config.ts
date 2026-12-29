import { defineConfig } from "@playwright/test";

// ビルド済みの storybook-static を配って検証する。負荷を抑えるため直列で走らせる。
// ::1 に固定する: WSL では閉じたポートへの 127.0.0.1 接続が拒否されずにタイムアウトし、起動前の確認が 2 分以上止まるため
export default defineConfig({
  testDir: "tests",
  testMatch: ["components.spec.ts"],
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  timeout: 60_000,
  use: { browserName: "chromium", headless: true },
  webServer: [
    { command: "npx vite preview --outDir storybook-static --host ::1 --port 6008 --strictPort", url: "http://[::1]:6008/iframe.html", reuseExistingServer: !process.env.CI },
  ],
});
