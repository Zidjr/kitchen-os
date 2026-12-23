import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const UI_APP_DIR = path.resolve(CURRENT_DIR, "..");
const REPO_ROOT = path.resolve(UI_APP_DIR, "../..");
const OUT_DIR = path.join(REPO_ROOT, "portfolio-screenshots", "kitchen-os");
const WEB_DIR = path.join(OUT_DIR, "web");

const PORT = 4183;
const BASE_URL = `http://127.0.0.1:${PORT}/kitchen-os/`;

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function prepareForCapture(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map(async (img) => {
        if (!img.complete) {
          await new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          });
        }
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
      }),
    );

    const broken = imgs
      .filter((img) => {
        const s = getComputedStyle(img);
        if (s.display === "none" || s.visibility === "hidden") return false;
        return !img.complete || img.naturalWidth === 0;
      })
      .map((img) => img.getAttribute("src"));

    if (broken.length > 0) {
      throw new Error(`Broken visible images before capture: ${broken.join(", ")}`);
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (!document.getElementById("__portfolio_capture_freeze")) {
      const style = document.createElement("style");
      style.id = "__portfolio_capture_freeze";
      style.textContent = `
        *, *::before, *::after {
          caret-color: transparent !important;
          animation: none !important;
          transition: none !important;
        }
        [data-testid="pwa-install-banner"],
        .pwa-toast,
        .dev-badge {
          display: none !important;
        }
      `;
      document.head.appendChild(style);
    }
  });
  await page.waitForTimeout(120);
}

async function enterStudioDemo(page, isMobile) {
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  // Switch to crisp English LTR for uniform developer portfolio presentation
  const langBtn = page.getByRole("button", { name: /^EN$/i });
  if (await langBtn.isVisible()) {
    await langBtn.click();
  }
  await page.getByTestId("onboarding-skip-btn").click();
  if (await page.getByTestId("tutorial-exit-btn").isVisible()) {
    await page.getByTestId("tutorial-exit-btn").click();
  }
  // Check off breakfast so macro progress bars show realistic filled state
  const ateBtn = page.getByTestId("ate-btn-breakfast");
  if (await ateBtn.isVisible()) {
    await ateBtn.click();
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  if (isMobile) {
    await page.waitForTimeout(100);
  }
}

async function main() {
  const distDir = path.join(UI_APP_DIR, "dist");
  if (!fs.existsSync(distDir)) {
    throw new Error("dist/ missing; run pnpm --filter ui-app build first");
  }

  fs.mkdirSync(WEB_DIR, { recursive: true });

  const server = spawn(
    "pnpm",
    ["exec", "vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { cwd: UI_APP_DIR, stdio: "ignore" },
  );

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({ headless: true, channel: "chrome" });

    try {
      // 1-3: Desktop @2x (1440x900)
      const desktopCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
      });
      const dPage = await desktopCtx.newPage();
      await enterStudioDemo(dPage, false);
      await prepareForCapture(dPage);
      await dPage.screenshot({ path: path.join(OUT_DIR, "01-desktop-hero.png"), fullPage: false });

      // 02: Signature Menu & Recipes showcase
      await dPage.getByTestId("nav-recipes").click();
      await dPage.evaluate(() => window.scrollTo(0, 0));
      await prepareForCapture(dPage);
      await dPage.screenshot({
        path: path.join(OUT_DIR, "02-desktop-feature.png"),
        fullPage: false,
      });

      // 03: Full Weekly Plan case-study overview
      await dPage.getByTestId("nav-plan").click();
      await dPage.evaluate(() => window.scrollTo(0, 0));
      await prepareForCapture(dPage);
      await dPage.screenshot({ path: path.join(OUT_DIR, "03-desktop-full.png"), fullPage: true });
      await desktopCtx.close();

      // 4-5: Mobile @2x (390x844, isMobile: true, hasTouch: true)
      const mobileCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      });
      const mPage = await mobileCtx.newPage();
      await enterStudioDemo(mPage, true);
      await prepareForCapture(mPage);
      await mPage.screenshot({ path: path.join(OUT_DIR, "04-mobile-hero.png"), fullPage: false });

      // 05: Signature mobile UX interaction (Menu + Filter Bottom Sheet open with selected filters)
      await mPage.getByTestId("mobile-nav-recipes").click();
      await mPage.getByTestId("recipes-filter-btn").click();
      await mPage.getByTestId("filter-cat-main").click();
      await mPage.getByTestId("filter-tag-quick").click();
      await prepareForCapture(mPage);
      await mPage.screenshot({
        path: path.join(OUT_DIR, "05-mobile-interaction.png"),
        fullPage: false,
      });
      await mobileCtx.close();
    } finally {
      await browser.close();
    }
  } finally {
    server.kill("SIGTERM");
  }

  // Generate 06-card-cover.webp (1200x630 < 180 KB) and web/ optimized WebP variants
  const pyScript = `
import json, os
from PIL import Image

out_dir = ${JSON.stringify(OUT_DIR)}
web_dir = ${JSON.stringify(WEB_DIR)}

# 06-card-cover.webp: clean top-aligned 1200:630 crop from 01-desktop-hero.png
hero = Image.open(os.path.join(out_dir, "01-desktop-hero.png")).convert("RGB")
w, h = hero.size
target_ratio = 1200 / 630
crop_h = min(h, int(round(w / target_ratio)))
cropped = hero.crop((0, 0, w, crop_h)).resize((1200, 630), Image.Resampling.LANCZOS)
cover_path = os.path.join(out_dir, "06-card-cover.webp")
q = 84
while q >= 50:
    cropped.save(cover_path, "WEBP", quality=q, method=6)
    if os.path.getsize(cover_path) < 180 * 1024:
        break
    q -= 4

specs = [
    ("01-desktop-hero.png", "01-desktop-hero.webp", 1600),
    ("02-desktop-feature.png", "02-desktop-feature.webp", 1600),
    ("03-desktop-full.png", "03-desktop-full.webp", 1600),
    ("04-mobile-hero.png", "04-mobile-hero.webp", 780),
    ("05-mobile-interaction.png", "05-mobile-interaction.webp", 780),
]
for src_name, dst_name, max_w in specs:
    im = Image.open(os.path.join(out_dir, src_name)).convert("RGB")
    if im.width > max_w:
        new_h = int(round(im.height * (max_w / im.width)))
        im = im.resize((max_w, new_h), Image.Resampling.LANCZOS)
    im.save(os.path.join(web_dir, dst_name), "WEBP", quality=84, method=6)

report = []
for fn in sorted(os.listdir(out_dir)):
    fp = os.path.join(out_dir, fn)
    if os.path.isfile(fp):
        with Image.open(fp) as im:
            report.append({"file": fn, "width": im.width, "height": im.height, "bytes": os.path.getsize(fp)})
for fn in sorted(os.listdir(web_dir)):
    fp = os.path.join(web_dir, fn)
    if os.path.isfile(fp):
        with Image.open(fp) as im:
            report.append({"file": f"web/{fn}", "width": im.width, "height": im.height, "bytes": os.path.getsize(fp)})

print(json.dumps(report, indent=2))
`;

  const reportJson = execFileSync("python3", ["-c", pyScript], { encoding: "utf8" });
  console.log(reportJson);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
