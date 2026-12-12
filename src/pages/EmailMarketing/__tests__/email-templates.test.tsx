import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAccountAccessStore } from "@/stores/account-access.store";

import { emailMarketingService } from "../services/email-marketing.service";
import TemplatesPage, { templateUsage } from "../templates.page";
import type { EmailTemplate } from "../types";
import { bestTemplate, templateTotals } from "../ui/email-report";

// Email marketing › Templates: totals, best template, usage words, category tabs, delete dialog.

vi.mock("notistack", () => ({ enqueueSnackbar: vi.fn() }));
vi.mock("@/components/subscription/FeatureGate", () => ({ FeatureGate: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/email/editor/rich-email-editor", () => ({
  EmailPreviewFrame: ({ title }: { title?: string }) => <div data-testid="frame">{title}</div>,
  RichEmailEditor: () => null,
}));
vi.mock("@/stores", async (orig) => {
  const state = { accountId: "w1", accountName: "Northstar" };
  return { ...(await orig<object>()), useAuthStore: (pick?: (s: unknown) => unknown) => (pick ? pick(state) : state) };
});

const stats = (campaigns: number, sent: number, delivered: number, opened: number, clicked: number) => ({
  campaigns,
  sent,
  delivered,
  opened,
  clicked,
  bounced: 0,
  unsubscribed: 0,
  openRate: delivered ? Math.round((opened / delivered) * 1000) / 10 : null,
  clickRate: delivered ? Math.round((clicked / delivered) * 1000) / 10 : null,
});

const OFFER: EmailTemplate = { id: "t1", name: "Diwali offer", subject: "20% off", html: "<p>x</p>", category: "offer", updatedAt: "2026-12-10T10:00:00Z", stats: stats(3, 1000, 1000, 400, 50), automations: [] };
const WELCOME: EmailTemplate = {
  id: "t2",
  name: "Welcome",
  subject: "Hi",
  html: "<p>y</p>",
  category: "welcome",
  updatedAt: "2026-12-11T10:00:00Z",
  stats: stats(1, 100, 100, 60, 10),
  automations: [{ id: "a1", name: "New lead welcome", status: "active" }],
};
const UNUSED: EmailTemplate = { id: "t3", name: "Newsletter", subject: "News", html: "<p>z</p>", category: "newsletter", updatedAt: "2026-12-01T10:00:00Z", stats: stats(0, 0, 0, 0, 0), automations: [] };

const mount = () => {
  vi.spyOn(emailMarketingService, "templates").mockResolvedValue({ data: { docs: [OFFER, WELCOME, UNUSED] } } as never);
  render(
    <MemoryRouter>
      <TemplatesPage />
    </MemoryRouter>,
  );
};

describe("email template helpers", () => {
  it("adds up results and rates over every template", () => {
    const t = templateTotals([OFFER, WELCOME, UNUSED]);
    expect(t).toMatchObject({ templates: 3, used: 2, campaigns: 4, sent: 1100, opened: 460, clicked: 60 });
    expect(t.openRate).toBe(41.8);
    expect(t.clickRate).toBe(5.5);
  });

  it("ranks the best open rate only with 20+ sent", () => {
    expect(bestTemplate([OFFER, WELCOME])?.id).toBe("t2");
    expect(bestTemplate([{ ...WELCOME, stats: stats(1, 10, 10, 9, 1) }, OFFER])?.id).toBe("t1");
    expect(bestTemplate([UNUSED])).toBeNull();
  });

  it("says where a template is used", () => {
    expect(templateUsage(OFFER)).toBe("3 campaigns");
    expect(templateUsage(WELCOME)).toBe("1 campaign and 1 automation");
    expect(templateUsage(UNUSED)).toBe("");
  });
});

describe("Templates page", () => {
  beforeEach(() => useAccountAccessStore.setState({ permissions: ["*"] } as never));
  afterEach(() => vi.restoreAllMocks());

  it("shows key numbers and results on each card", async () => {
    mount();
    expect(await screen.findByText("Diwali offer")).toBeInTheDocument();
    const numbers = screen.getByRole("region", { name: "Key numbers" });
    expect(numbers).toHaveTextContent("1,100");
    expect(numbers).toHaveTextContent("41.8%");
    expect(screen.getByText(/Used in 1 campaign and 1 automation/)).toBeInTheDocument();
    expect(screen.getByText("Not used yet")).toBeInTheDocument();
  });

  it("filters by category tab", async () => {
    const user = userEvent.setup();
    mount();
    await screen.findByText("Diwali offer");
    await user.click(screen.getByRole("tab", { name: /Welcome/ }));
    expect(screen.queryByText("Diwali offer")).not.toBeInTheDocument();
    expect(screen.getAllByText("Welcome").length).toBeGreaterThan(0);
  });

  it("asks before deleting and explains what keeps working", async () => {
    const user = userEvent.setup();
    const del = vi.spyOn(emailMarketingService, "deleteTemplate").mockResolvedValue({ data: {} } as never);
    mount();
    await screen.findByText("Diwali offer");
    await user.click(screen.getByRole("button", { name: "Actions for Welcome" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("They keep their own copy");
    await user.click(within(dialog).getByRole("button", { name: "Delete template" }));
    await waitFor(() => expect(del).toHaveBeenCalledWith("w1", "t2"));
  });

  it("hides change actions from view-only users", async () => {
    useAccountAccessStore.setState({ permissions: ["emailMarketing.view"] } as never);
    mount();
    await screen.findByText("Diwali offer");
    expect(screen.queryByRole("button", { name: /New template/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download PDF/ })).toBeInTheDocument();
  });
});
