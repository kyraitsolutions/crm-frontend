import type { Page } from "@playwright/test";

/**
 * Signs a fake user in and answers the app-shell API calls, so a page can be opened in a
 * real browser without a backend. Page-specific routes are added by the caller afterwards
 * (Playwright matches the most recently added route first).
 */

export const ACCOUNT = "acc1";
export const API = "http://localhost:3000";

export const envelope = (result: unknown) => ({ success: true, responseStatusCode: 200, responseMessage: "ok", result });

export const e2eUser = {
  id: 1,
  email: "e2e@kyra.test",
  firstName: "Aanya",
  lastName: "Sharma",
  profilePicture: "",
  createdAt: "",
  updatedAt: "",
  onboarding: true,
  role: { name: "OWNER", level: 1 },
  organization: { id: "org1", name: "Kyra" },
  userProfile: { firstName: "Aanya", lastName: "Sharma", organizationName: "Kyra", accountType: "paid", profilePicture: "" },
  account: { id: ACCOUNT },
  subscription: { planId: "p", startedAt: new Date(), expiresAt: new Date() },
  permissions: ["*"],
};

export async function stubApp(page: Page) {
  const cookie = (name: string, value: string) => ({
    name,
    value: encodeURIComponent(JSON.stringify(value)),
    domain: "127.0.0.1",
    path: "/",
  });
  await page.context().addCookies([
    cookie("_pre_app_au_t*h_t/o*ke*n-pmn", "e2e-token"),
    cookie("_pre-app-account-xd-uid-pmn", ACCOUNT),
    cookie("_pre-app-account-xd-nm-pmn", "Northstar"),
  ]);
  await page.addInitScript(() => localStorage.setItem("notification_prompt_seen", "true"));

  await page.route(`${API}/api/**`, (route) => route.fulfill({ json: envelope({ doc: {}, docs: [] }) }));
  await page.route(`${API}/api/auth/me**`, (route) => route.fulfill({ json: envelope({ doc: e2eUser }) }));
  await page.route(`${API}/api/account`, (route) =>
    route.fulfill({ json: envelope({ docs: [{ id: ACCOUNT, accountName: "Northstar" }] }) }),
  );
  await page.route(`${API}/api/account/${ACCOUNT}/access`, (route) =>
    route.fulfill({ json: envelope({ doc: { accountId: ACCOUNT, role: "ADMIN", permissions: ["*"] } }) }),
  );
  await page.route(`${API}/api/subscription`, (route) =>
    route.fulfill({
      json: envelope({
        doc: {
          isExpired: false,
          isActive: true,
          isTrial: false,
          features: {},
          limits: {},
          usage: {},
          plan: { name: "Pro" },
          trial: { daysRemaining: 0 },
          expirationPrompt: { shouldShow: false },
        },
      }),
    }),
  );
}

/** Lets the page grow past the app's inner scroller so a full-page screenshot shows everything. */
export async function expandScrollers(page: Page) {
  await page.evaluate(() => {
    const grow = (el: HTMLElement) => {
      el.style.setProperty("height", "auto", "important");
      el.style.setProperty("max-height", "none", "important");
      el.style.setProperty("overflow-y", "visible", "important");
    };
    [document.documentElement, document.body, document.getElementById("root")].forEach((el) => el && grow(el));
    const anchor = document.querySelector("[data-kyra-content]");
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("#root *"))) {
      const style = getComputedStyle(el);
      const fixedHeight = el.scrollHeight > el.clientHeight + 1 || /(auto|scroll|hidden)/.test(style.overflowY);
      if (fixedHeight && anchor && (el.contains(anchor) || anchor.contains(el))) grow(el);
    }
  });
}

/** Content that is cut off: wider than the screen, or poking out of an ancestor that hides overflow. */
export async function clippedContent(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("[data-kyra-content] *"))) {
      if (!(el instanceof HTMLElement)) continue;
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      // The nearest box that hides overflow cuts it off; past a scroller (a wide table that
      // scrolls sideways) the window width no longer matters.
      let limit = Infinity;
      let parent = el.parentElement;
      let scrolls = false;
      while (parent) {
        const style = getComputedStyle(parent);
        if (/(auto|scroll)/.test(style.overflowX)) {
          scrolls = true;
          break;
        }
        if (/(hidden|clip)/.test(style.overflowX)) limit = Math.min(limit, parent.getBoundingClientRect().right);
        parent = parent.parentElement;
      }
      if (!scrolls) limit = Math.min(limit, width);
      if (box.right > limit + 1) {
        out.push(`${el.tagName.toLowerCase()} "${(el.textContent || "").trim().slice(0, 30)}" → ${Math.round(box.right)}px > ${Math.round(limit)}px`);
      }
    }
    return out.slice(0, 15);
  });
}

/**
 * Makes the window as tall as the page's content so one screenshot shows everything.
 * (The app scrolls inside <main>, so Playwright's fullPage option only sees one screen.)
 */
export async function growToContent(page: Page, width: number) {
  const height = await page.evaluate(() => {
    let tallest = document.documentElement.scrollHeight;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("#root *"))) {
      if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) {
        tallest = Math.max(tallest, el.scrollHeight + el.getBoundingClientRect().top + 80);
      }
    }
    return Math.min(Math.ceil(tallest), 6000);
  });
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(300);
}
