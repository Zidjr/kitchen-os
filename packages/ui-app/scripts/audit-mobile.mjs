import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const UI_APP_DIR = path.resolve(CURRENT_DIR, "..");
const PORT = 4182;
const BASE_URL = `http://127.0.0.1:${PORT}/kitchen-os/`;

const MOBILE_VIEWPORTS = [
  { name: "360x800", width: 360, height: 800 },
  { name: "390x844", width: 390, height: 844 },
  { name: "430x932", width: 430, height: 932 },
];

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

async function auditViewportState(page, label, isMobile) {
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
  });

  const result = await page.evaluate(
    ({ checkMobile }) => {
      const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;

      const brokenImages = Array.from(document.querySelectorAll("img"))
        .filter((img) => {
          const style = getComputedStyle(img);
          if (style.display === "none" || style.visibility === "hidden") return false;
          return !img.complete || img.naturalWidth === 0;
        })
        .map((img) => img.getAttribute("src"));

      const tinyInputs = [];
      for (const el of document.querySelectorAll("input, select, textarea")) {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const size = parseFloat(style.fontSize);
        if (Number.isFinite(size) && size < 16) {
          tinyInputs.push(`${el.tagName}:${size}px`);
        }
      }

      const smallTargets = [];
      const visibleInteractive = [];
      const dialog = document.querySelector('[role="dialog"]');
      const scopeRoot = dialog || document;

      const isInsideFixedNav = (el) =>
        Boolean(
          el.closest("header") ||
          el.closest('nav[aria-label="Mobile navigation"], nav[aria-label="التنقل"]'),
        );

      if (checkMobile) {
        for (const el of scopeRoot.querySelectorAll(
          "button, a, summary, [role='tab'], input:not([type='file'])",
        )) {
          const style = getComputedStyle(el);
          if (style.display === "none" || style.visibility === "hidden") continue;
          const closedDetails = el.closest("details:not([open])");
          if (closedDetails && el.tagName !== "SUMMARY") continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          visibleInteractive.push({
            tag: el.tagName,
            fixedNav: isInsideFixedNav(el),
            stickyBar: Boolean(el.closest('[class*="mobileStickyBar"]')),
            testId: el.getAttribute("data-testid") || el.textContent?.trim().slice(0, 24),
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          });
          if (r.height < 43.5 || r.width < 43.5) {
            smallTargets.push(
              `${el.tagName}[${el.getAttribute("data-testid") || el.textContent?.trim().slice(0, 20)}]: ${Math.round(r.width)}x${Math.round(r.height)}`,
            );
          }
        }
      }

      // Check overlapping sibling interactive boxes in the same layer
      const overlaps = [];
      for (let i = 0; i < visibleInteractive.length; i += 1) {
        for (let j = i + 1; j < visibleInteractive.length; j += 1) {
          const a = visibleInteractive[i];
          const b = visibleInteractive[j];
          if (a.fixedNav !== b.fixedNav) continue;
          if (a.stickyBar !== b.stickyBar) continue;
          const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ox > 4 && oy > 4) {
            overlaps.push(`${a.testId} <-> ${b.testId} (${Math.round(ox)}x${Math.round(oy)})`);
          }
        }
      }

      const topNav = document.querySelector("header");
      const mobileNav = document.querySelector(
        'nav[aria-label="Mobile navigation"], nav[aria-label="التنقل"]',
      );

      let sheetOverflowDvh = 0;
      if (checkMobile && dialog) {
        const card = dialog.firstElementChild;
        if (card) {
          const maxAllowed = window.innerHeight * 0.855;
          const h = card.getBoundingClientRect().height;
          if (h > maxAllowed) {
            sheetOverflowDvh = Math.round(h - maxAllowed);
          }
        }
      }

      let bottomObscured = 0;
      if (checkMobile && !dialog && mobileNav) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const navTop = mobileNav.getBoundingClientRect().top;
        const mainEl = document.querySelector("main");
        const lastEl = mainEl?.lastElementChild;
        if (lastEl) {
          const contentBottom = lastEl.getBoundingClientRect().bottom;
          if (contentBottom > navTop + 2) {
            bottomObscured = Math.round(contentBottom - navTop);
          }
        }
        window.scrollTo(0, 0);
      }

      return {
        overflow,
        brokenImages,
        tinyInputs,
        smallTargets,
        overlaps,
        bottomObscured,
        sheetOverflowDvh,
        topNavHeight: topNav ? Math.round(topNav.getBoundingClientRect().height) : null,
        mobileNavHeight: mobileNav ? Math.round(mobileNav.getBoundingClientRect().height) : null,
      };
    },
    { checkMobile: isMobile },
  );

  const problems = [];
  if (result.overflow > 1) problems.push(`horizontal overflow ${result.overflow}px`);
  if (result.brokenImages.length > 0)
    problems.push(`broken images: ${result.brokenImages.join(", ")}`);
  if (result.tinyInputs.length > 0) problems.push(`inputs <16px: ${result.tinyInputs.join(", ")}`);
  if (result.smallTargets.length > 0)
    problems.push(`tap targets <44px: ${result.smallTargets.join(", ")}`);
  if (result.overlaps.length > 0) problems.push(`overlaps: ${result.overlaps.join(", ")}`);
  if (result.bottomObscured > 0)
    problems.push(`bottom main content obscured by ${result.bottomObscured}px`);
  if (result.sheetOverflowDvh > 0)
    problems.push(`bottom sheet exceeds 85dvh by ${result.sheetOverflowDvh}px`);

  console.log(
    `[${label}] overflow=${result.overflow} broken=${result.brokenImages.length} tinyInputs=${result.tinyInputs.length} smallTargets=${result.smallTargets.length} overlaps=${result.overlaps.length} bottomObscured=${result.bottomObscured} topNav=${result.topNavHeight} bottomNav=${result.mobileNavHeight}`,
  );
  if (problems.length > 0) {
    throw new Error(`[${label}] QA failure:\n  - ${problems.join("\n  - ")}`);
  }
}

async function main() {
  const distDir = path.join(UI_APP_DIR, "dist");
  if (!fs.existsSync(distDir)) {
    throw new Error("dist/ does not exist; run pnpm --filter ui-app build first");
  }

  const server = spawn(
    "pnpm",
    ["exec", "vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { cwd: UI_APP_DIR, stdio: "ignore" },
  );

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({ headless: true, channel: "chrome" });

    try {
      for (const vp of MOBILE_VIEWPORTS) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          isMobile: true,
          hasTouch: true,
          deviceScaleFactor: 2,
        });
        const page = await context.newPage();
        const errors = [];
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        page.on("pageerror", (e) => errors.push(e.message));

        await page.goto(BASE_URL, { waitUntil: "networkidle" });
        await auditViewportState(page, `${vp.name}:onboarding`, true);

        // Skip onboarding -> dismiss tutorial cleanly
        await page.getByTestId("onboarding-skip-btn").click();
        await page.getByTestId("tutorial-exit-btn").click();

        await auditViewportState(page, `${vp.name}:today`, true);

        // Audit Detail Sheet & Swap Sheet on mobile
        await page.getByTestId("today-meal-open-breakfast").click();
        await auditViewportState(page, `${vp.name}:detail-sheet`, true);
        await page.getByTestId("modal-close-btn").click();

        await page.getByTestId("swap-btn-breakfast").click();
        await auditViewportState(page, `${vp.name}:swap-sheet`, true);
        await page.getByTestId("modal-close-btn").click();

        await page.getByTestId("mobile-nav-plan").click();
        await auditViewportState(page, `${vp.name}:plan`, true);

        await page.getByTestId("mobile-nav-shop").click();
        await auditViewportState(page, `${vp.name}:shop`, true);

        await page.getByTestId("mobile-nav-recipes").click();
        await auditViewportState(page, `${vp.name}:recipes`, true);

        // Open Filter Bottom Sheet -> select Main -> Show Results -> check active chips -> Back-button dismiss
        await page.getByTestId("recipes-filter-btn").click();
        await auditViewportState(page, `${vp.name}:recipes-filter-sheet`, true);

        // Test Back-button dismissal on mobile sheet!
        await page.goBack();
        const sheetVisibleAfterBack = await page.getByTestId("filter-show-results-btn").isVisible();
        if (sheetVisibleAfterBack) {
          throw new Error(`[${vp.name}] Browser Back button did not dismiss Filter Bottom Sheet!`);
        }

        // Re-open Filter sheet, select category + quick tag, Show Results -> verify removable chip row
        await page.getByTestId("recipes-filter-btn").click();
        await page.getByTestId("filter-cat-main").click();
        await page.getByTestId("filter-tag-quick").click();
        await page.getByTestId("filter-show-results-btn").click();
        const chipsVisible = await page.getByTestId("active-filter-chips").isVisible();
        if (!chipsVisible) {
          throw new Error(`[${vp.name}] Active filter chips row did not appear!`);
        }
        await auditViewportState(page, `${vp.name}:recipes-filtered`, true);

        // Audit Custom Recipe Builder Sheet on mobile
        await page.getByTestId("open-recipe-builder-btn").click();
        await auditViewportState(page, `${vp.name}:builder-sheet`, true);
        await page.getByTestId("modal-close-btn").click();

        // Test Settings sheet + English LTR toggle
        await page.getByTestId("open-settings-btn").click();
        await auditViewportState(page, `${vp.name}:settings-sheet`, true);
        await page.getByTestId("modal-close-btn").click();

        await page.getByTestId("lang-toggle").click();
        await page.getByTestId("mobile-nav-today").click();
        await auditViewportState(page, `${vp.name}:today-en`, true);

        if (errors.length > 0) {
          throw new Error(`[${vp.name}] Console/page errors: ${errors.join("; ")}`);
        }
        await context.close();
      }

      // Desktop 1440x900 integrity check
      const desktopCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
      });
      const dPage = await desktopCtx.newPage();
      const dErrors = [];
      dPage.on("console", (m) => {
        if (m.type() === "error") dErrors.push(m.text());
      });
      dPage.on("pageerror", (e) => dErrors.push(e.message));

      await dPage.goto(BASE_URL, { waitUntil: "networkidle" });
      await auditViewportState(dPage, "1440x900:onboarding", false);
      await dPage.getByTestId("onboarding-skip-btn").click();
      await dPage.getByTestId("tutorial-exit-btn").click();
      await auditViewportState(dPage, "1440x900:today", false);
      await dPage.getByTestId("nav-plan").click();
      await auditViewportState(dPage, "1440x900:plan", false);
      await dPage.getByTestId("nav-shop").click();
      await auditViewportState(dPage, "1440x900:shop", false);
      await dPage.getByTestId("nav-recipes").click();
      await auditViewportState(dPage, "1440x900:recipes", false);

      if (dErrors.length > 0) {
        throw new Error(`[1440x900] Console/page errors: ${dErrors.join("; ")}`);
      }
      await desktopCtx.close();

      console.log("ALL MOBILE & DESKTOP QA AUDITS PASSED!");
    } finally {
      await browser.close();
    }
  } finally {
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
