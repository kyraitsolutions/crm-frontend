import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { channelLabel, deviceSummary, placeOf, shortUrl, sourceName } from "@/lib/lead-origin";
import LeadSourceCard from "@/pages/LeadCentre/components/detail/LeadSourceCard";
import type { ILead } from "@/pages/LeadCentre/types/lead.type";
import { LeadChannelsCard, LeadLocationsCard, LeadPagesCard } from "@/pages/Dashboard/home/components/lead-origin-cards";
import type { DashboardHome } from "@/pages/Dashboard/home/dashboard-home.service";
import { embedCode } from "@/pages/LeadForms/lead-form.api";

// Where a lead came from: labels, the lead page card and the dashboard cards.

const lead = (patch: Partial<ILead>): ILead =>
  ({
    id: "l1",
    accountId: "a1",
    name: "Riya Sen",
    stage: "new",
    status: "active",
    source: { name: "webform" },
    assignedTo: { userId: "u1", firstName: "A", profilePicture: "" },
    createdAt: "2026-12-30T10:00:00.000Z",
    updatedAt: "2026-12-30T10:00:00.000Z",
    ...patch,
  }) as ILead;

describe("lead origin words", () => {
  it("describes the phone, place and page plainly", () => {
    expect(deviceSummary({ type: "mobile", os: "Android", osVersion: "17", brand: "vivo", model: "V2503", inApp: "Instagram", browser: "Android WebView" })).toEqual({
      title: "Vivo V2503",
      detail: "Android 17 · Instagram's browser",
    });
    expect(deviceSummary({ type: "desktop", os: "Windows", osVersion: "10/11", browser: "Chrome", browserVersion: "131" })).toEqual({ title: "Windows 10/11", detail: "Chrome 131" });
    expect(deviceSummary({ type: "server", browser: "axios" }).title).toBe("Sent by a server");
    expect(placeOf({ city: "Kolkata", region: "West Bengal", country: "India" })).toBe("Kolkata, West Bengal, India");
    expect(placeOf({ city: "Delhi", region: "Delhi", country: "India" })).toBe("Delhi, India");
    expect(shortUrl("https://www.arohapalms.com/contact-us/?utm_source=ig")).toBe("arohapalms.com/contact-us");
    expect(channelLabel("organic_social")).toBe("Social (organic)");
    expect(sourceName("chatgpt.com")).toBe("ChatGPT");
  });
});

describe("Where they came from (lead page)", () => {
  it("shows the visitor's place, device, page and campaign", () => {
    render(
      <LeadSourceCard
        lead={lead({
          source: { name: "webform", url: "https://arohapalms.com/contact-us" },
          meta: {
            ip: "49.37.10.2",
            userAgent: "Mozilla/5.0 … Instagram 460.0",
            location: { city: "Kolkata", region: "West Bengal", country: "India", countryCode: "IN", timezone: "Asia/Kolkata", isp: "Reliance Jio" },
            device: { type: "mobile", os: "Android", osVersion: "17", brand: "vivo", model: "V2503", inApp: "Instagram" },
            page: { url: "https://arohapalms.com/contact-us", landingPage: "https://arohapalms.com/?utm_campaign=reels", referrer: "https://l.instagram.com/" },
            attribution: { channel: "organic_social", source: "instagram", medium: "social", campaign: "reels" },
            visitor: { visits: 2, pagesViewed: 5, firstVisitAt: "2026-12-28T09:00:00.000Z", language: "en-IN" },
          },
        })}
      />,
    );
    const card = screen.getByRole("region", { name: "Where they came from" });
    expect(within(card).getByText("Lead form")).toBeInTheDocument();
    expect(within(card).getByText("Social (organic)")).toBeInTheDocument();
    expect(within(card).getByText("via Instagram")).toBeInTheDocument();
    expect(within(card).getByText("Kolkata, West Bengal, India")).toBeInTheDocument();
    expect(within(card).getByText("Asia/Kolkata · Reliance Jio")).toBeInTheDocument();
    expect(within(card).getByText("Vivo V2503")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: /arohapalms\.com\/contact-us/ })).toHaveAttribute("href", "https://arohapalms.com/contact-us");
    expect(within(card).getByText("reels · instagram / social")).toBeInTheDocument();
    expect(within(card).getByText("2 visits · 5 pages · first on 28 Dec 2026")).toBeInTheDocument();
    expect(within(card).getByText("49.37.10.2")).toBeInTheDocument();
  });

  it("explains when an outside lead has no details, and stays away from hand-added leads", () => {
    const { rerender, container } = render(<LeadSourceCard lead={lead({ source: { name: "chatbot" } })} />);
    expect(screen.getByText(/No visitor details for this lead/)).toBeInTheDocument();
    rerender(<LeadSourceCard lead={lead({ source: { name: "manual" }, meta: { ip: "1.2.3.4", location: { city: "" } } })} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("Where leads come from (dashboard)", () => {
  const data = {
    leadOrigins: {
      total: 12,
      tracked: 9,
      channels: [
        { key: "organic_social", count: 6, won: 2 },
        { key: "google_ads", count: 4, won: 1 },
        { key: "untracked", count: 2, won: 0 },
      ],
      places: [{ city: "Kolkata", region: "West Bengal", country: "India", countryCode: "IN", count: 5 }],
      regions: [{ region: "West Bengal", country: "India", countryCode: "IN", count: 5 }],
      countries: [{ country: "India", countryCode: "IN", count: 9 }],
      devices: [
        { key: "mobile", count: 6 },
        { key: "desktop", count: 3 },
      ],
      pages: [{ host: "arohapalms.com", path: "/contact-us", count: 7 }],
      campaigns: [{ campaign: "reels", source: "instagram", medium: "social", count: 3 }],
    },
  } as unknown as DashboardHome;

  it("ranks channels and says how many leads are tracked", () => {
    render(<LeadChannelsCard data={data} />);
    const card = screen.getByRole("region", { name: "Lead channels" });
    expect(within(card).getByText("9 of 12 leads in this period have visitor details")).toBeInTheDocument();
    const rows = within(card).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Social (organic)");
    expect(rows[0]).toHaveTextContent("50%");
    expect(rows[2]).toHaveTextContent("Not tracked");
  });

  it("groups locations by city, state or country", async () => {
    render(<LeadLocationsCard data={data} />);
    const card = screen.getByRole("region", { name: "Lead locations" });
    expect(within(card).getByText("Kolkata")).toBeInTheDocument();
    expect(within(card).getByText("West Bengal, India")).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("tab", { name: "Country" }));
    expect(within(card).getByText("India")).toBeInTheDocument();
    expect(within(card).getByText("100%")).toBeInTheDocument();
  });

  it("shows devices, pages and campaigns", () => {
    render(<LeadPagesCard data={data} />);
    expect(screen.getByText("66.7%")).toBeInTheDocument();
    expect(screen.getByText("/contact-us")).toBeInTheDocument();
    expect(screen.getByText("reels")).toBeInTheDocument();
    expect(screen.getByText("Instagram / social")).toBeInTheDocument();
  });

  it("is empty, not broken, against an older API without leadOrigins", () => {
    render(<LeadLocationsCard data={{} as DashboardHome} />);
    expect(screen.getByText(/Locations show up for new leads/)).toBeInTheDocument();
  });
});

describe("lead form embed", () => {
  it("adds the tracking script after the iframe", () => {
    const code = embedCode("f1", "https://app.kyra");
    expect(code).toContain('src="https://app.kyra/f/f1?embed=1"');
    expect(code).toContain('<script src="https://app.kyra/kyra-track.js" async></script>');
  });
});
