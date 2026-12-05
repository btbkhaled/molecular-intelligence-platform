/**
 * Marketing screenshot capture.
 *
 * Usage:
 *   pnpm build && pnpm start -p 3200
 *   node marketing/capture-screenshots.mjs
 *
 * Requires Google Chrome and playwright-core (dev dependency).
 * Screenshots are captured at 1600x1000, 2x, then resized to 1920x1200 with
 * macOS `sips`. Override APP_URL or CHROME_PATH when needed.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(__dirname, "screenshots");
const assetsDir = resolve(__dirname, "assets");
const baseUrl = process.env.APP_URL ?? "http://localhost:3200";
const chromePath =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const gefitinib =
  "COC1=C(C=C2C(=C1)N=CN=C2NC3=CC(=C(C=C3)F)Cl)OCCCN4CCOCC4";

mkdirSync(outputDir, { recursive: true });
mkdirSync(assetsDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--force-color-profile=srgb", "--hide-scrollbars"],
});

const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
  colorScheme: "dark",
  locale: "en-US",
  timezoneId: "Europe/Paris",
});

const page = await context.newPage();
page.on("console", (message) => {
  if (message.type() === "error") {
    console.error(`[browser console] ${message.text()}`);
  }
});

async function prepare(path, options = {}) {
  const { waits = [], delay = 1200, scrollY = 0 } = options;
  await page.goto(`${baseUrl}${path}`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.evaluate(() =>
    Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]),
  );

  for (const wait of waits) {
    const label = wait.selector ?? wait.text;
    console.log(`  waiting for: ${label}`);
    if (wait.selector) {
      await page.locator(wait.selector).first().waitFor({
        state: "visible",
        timeout: wait.timeout ?? 120_000,
      });
    } else if (wait.text) {
      await page.getByText(wait.text, { exact: false }).first().waitFor({
        state: "visible",
        timeout: wait.timeout ?? 120_000,
      });
    }
  }

  await page.waitForTimeout(delay);
  if (options.before) await options.before();
  if (options.after) await options.after();
  if (scrollY > 0) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
  }
  await page.waitForTimeout(600);
}

async function capture(name, options = {}) {
  console.log(`capturing ${name} (${options.path})`);
  await page.setViewportSize(options.viewport ?? { width: 1600, height: 1000 });
  await prepare(options.path, options);
  const raw = resolve(outputDir, `.raw-${name}.png`);
  const final = resolve(outputDir, `${name}.png`);
  await page.screenshot({
    path: raw,
    fullPage: Boolean(options.fullPage),
    animations: "disabled",
    caret: "hide",
  });
  try {
    execFileSync("sips", ["-Z", "2400", raw, "--out", final], {
      stdio: "ignore",
    });
    execFileSync("rm", ["-f", raw]);
  } catch {
    console.warn(`sips resize failed for ${name}; keeping raw file.`);
  }
  console.log(`captured ${name}.png`);
}

await page.addStyleTag({
  content:
    "*{scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}",
});

await capture("01-landing", {
  path: "/",
  waits: [{ text: "Molecular intelligence," }],
  delay: 1500,
});

await capture("02-explorer", {
  path: `/explorer?smiles=${encodeURIComponent(gefitinib)}`,
  waits: [{ text: "Physicochemical profile" }, { text: "Drug-likeness checks" }],
  delay: 1200,
});

await capture("03-similarity", {
  path: `/similarity?smiles=${encodeURIComponent(gefitinib)}`,
  waits: [{ text: "top 12" }, { text: "Tanimoto" }],
  delay: 1800,
  scrollY: 120,
});

await capture("04-library", {
  path: "/library",
  waits: [{ text: "RDKit ready" }],
  delay: 600,
  before: async () => {
    await page
      .locator('input[type="file"]')
      .setInputFiles(resolve(__dirname, "demo-library.csv"));
  },
  after: async () => {
    await page.getByText("Processing results").first().waitFor({ timeout: 120_000 });
    // Let the upload toast fade so it does not overlap the navigation bar.
    await page.waitForTimeout(5200);
  },
});

await capture("05-qsar", {
  path: `/qsar?smiles=${encodeURIComponent(gefitinib)}`,
  waits: [{ text: "Predicted pIC50" }, { text: "90% conformal interval" }],
  delay: 1200,
});

await capture("06-admet", {
  path: "/admet",
  waits: [{ text: "ADMET ready" }],
  delay: 400,
  before: async () => {
    await page.getByRole("button", { name: /Predict ADMET profile/i }).click();
  },
  after: async () => {
    await page.getByText("Absorption").first().waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1200);
  },
  scrollY: 200,
});

await capture("07-explainability", {
  path: "/explainability",
  waits: [{ text: "TreeSHAP descriptor importance" }],
  delay: 1500,
  scrollY: 180,
});

await capture("08-ranking", {
  path: "/ranking",
  waits: [{ text: "Ranked candidates" }, { text: "Stability" }],
  delay: 2000,
  scrollY: 80,
  // Wider viewport keeps the full ranking table visible in the marketing shot.
  viewport: { width: 1920, height: 1200 },
});

await capture("09-benchmarks", {
  path: "/benchmarks",
  waits: [{ text: "Dataset audit" }, { text: "QSAR benchmark" }],
  delay: 800,
  scrollY: 80,
});

await capture("10-reports", {
  path: "/reports",
  waits: [{ text: "Report center" }],
  delay: 800,
});

await capture("11-methodology", {
  path: "/methodology",
  waits: [{ text: "Methodology" }],
  delay: 800,
});

// Mobile proof of the responsive landing page.
const mobile = await browser.newContext({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: 3,
  colorScheme: "dark",
  locale: "en-US",
  isMobile: true,
  hasTouch: true,
});
const mobilePage = await mobile.newPage();
await mobilePage.goto(`${baseUrl}/`, { waitUntil: "domcontentloaded", timeout: 60_000 });
await mobilePage.evaluate(() =>
  Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]),
);
await mobilePage.getByText("Molecular intelligence,", { exact: false }).first().waitFor({
  timeout: 60_000,
});
await mobilePage.waitForTimeout(1500);
await mobilePage.screenshot({
  path: resolve(outputDir, "12-mobile-landing.png"),
  animations: "disabled",
  caret: "hide",
});
await mobile.close();
console.log("captured 12-mobile-landing.png");

// Social / launch card.
const social = await browser.newContext({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
  colorScheme: "dark",
});
const socialPage = await social.newPage();
await socialPage.goto(`file://${resolve(__dirname, "social-card.html")}`, {
  waitUntil: "load",
});
await socialPage.evaluate(() => document.fonts.ready);
await socialPage.waitForTimeout(800);
await socialPage.screenshot({
  path: resolve(assetsDir, "social-card.png"),
  animations: "disabled",
});
await social.close();
console.log("captured assets/social-card.png");

await browser.close();
