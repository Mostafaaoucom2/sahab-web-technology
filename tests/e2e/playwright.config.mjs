import { defineConfig, devices } from "@playwright/test";

export const BASE = process.env.SAHAB_URL || "https://review-phase-1.sahab-web-technology.pages.dev";

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: "report.json" }]],
  use: { baseURL: BASE, screenshot: "only-on-failure", trace: "off" },
  projects: [
    { name: "ar-mobile-360", use: { ...devices["Pixel 5"], browserName: "chromium", viewport: { width: 360, height: 780 } } },
    { name: "ar-mobile-390", use: { ...devices["Pixel 5"], browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "en-desktop", use: { ...devices["Desktop Chrome"], browserName: "chromium" } },
  ],
});
