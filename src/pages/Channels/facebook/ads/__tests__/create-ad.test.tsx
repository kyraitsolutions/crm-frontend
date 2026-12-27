import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";

import { facebookGroupsFor } from "../../settings/facebook-settings-nav";
import { useMetaAdsStore } from "../../store/meta-ads.store";
import CreateAdPage from "../create/CreateAdPage";
import { EMPTY_DRAFT, stepProblems, toCreateBody, type TCreateOptions } from "../create/create-ad.state";
import type { TAdsStatus } from "../meta-ads.api";

const { perms, api, createApi, toastError, toastSuccess } = vi.hoisted(() => ({
  perms: { list: [] as string[] },
  api: { status: vi.fn() },
  createApi: {
    options: vi.fn(),
    leadForms: vi.fn(),
    posts: vi.fn(),
    searchPlaces: vi.fn(),
    searchInterests: vi.fn(),
    uploadImage: vi.fn(),
    estimate: vi.fn(),
    create: vi.fn(),
    publish: vi.fn(),
  },
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/stores", () => ({ useAuthStore: (pick: (s: { accountId: string }) => unknown) => pick({ accountId: "acc1" }) }));
vi.mock("@/stores/account-access.store", () => ({ useAccountAccessStore: (pick: (s: { permissions: string[] }) => unknown) => pick({ permissions: perms.list }) }));
vi.mock("@/stores/integration.store", () => ({ useIntegrationStore: (pick: (s: { getIntegration: () => void }) => unknown) => pick({ getIntegration: vi.fn() }) }));
vi.mock("../../services/meta.service", () => ({ metaService: { connect: vi.fn() } }));
vi.mock("../meta-ads.api", () => ({ metaAdsApi: api }));
vi.mock("../create/create-ad.state", async (orig) => ({ ...(await orig<object>()), createAdApi: createApi }));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = toastError; } }));

const STATUS: TAdsStatus = {
  connected: true,
  adsAllowed: true,
  canManage: true,
  missingScopes: [],
  adAccounts: [{ id: "act_2", accountId: "2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata", accountStatus: 1, businessName: null, status: { label: "Active", health: "active" } }],
  activeAdAccountId: "act_2",
  syncedAt: null,
};

const OPTIONS: TCreateOptions = {
  adAccount: { id: "act_2", name: "Studio North Ads", currency: "INR", timezoneName: "Asia/Kolkata" },
  minDailyBudget: 85,
  canManage: true,
  pages: [{ id: "111222333", name: "Studio North", picture: null, instagram: null }],
  activePageId: "111222333",
  callToActions: { lead: ["SIGN_UP", "LEARN_MORE"], traffic: ["LEARN_MORE"], messages: ["WHATSAPP_MESSAGE", "MESSAGE_PAGE"], boost: [] },
};

const renderWizard = () =>
  render(
    <MemoryRouter initialEntries={[FACEBOOK_PATHS.CREATE_AD]}>
      <Routes>
        <Route path={FACEBOOK_PATHS.CREATE_AD} element={<CreateAdPage />} />
        <Route path={`${FACEBOOK_PATHS.CAMPAIGNS}/:campaignId`} element={<p>Campaign page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const next = (user: UserEvent) => user.click(screen.getByRole("button", { name: /^Next/ }));

/** Goal → Audience → Budget → Ad for a lead ad, stopping on Review. */
async function fillLeadAd(user: UserEvent) {
  await user.click(await screen.findByRole("radio", { name: /Get leads with a form/ }));
  await user.type(screen.getByLabelText("Campaign name"), "Diwali leads");
  await next(user);

  await user.type(await screen.findByLabelText("Add a place"), "Kol");
  await user.click(await screen.findByRole("option", { name: /Kolkata/ }));
  await next(user);

  await user.type(await screen.findByLabelText(/Amount per day/), "500");
  await next(user);

  await user.upload(await screen.findByLabelText("Ad picture file"), new File(["png-bytes"], "offer.png", { type: "image/png" }));
  await screen.findByRole("img", { name: "Ad picture" });
  await user.type(screen.getByLabelText("Ad text"), "Book a free design consultation.");
  await user.click(screen.getByLabelText("Lead form"));
  await user.click(await screen.findByRole("option", { name: /Website enquiry/ }));
  await next(user);
  await screen.findByText("Check and save");
}

beforeEach(() => {
  vi.clearAllMocks();
  useMetaAdsStore.getState().reset();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  perms.list = ["facebook.view", "metaAds.view", "metaAds.create", "metaAds.edit", "metaAds.send"];
  api.status.mockResolvedValue(STATUS);
  createApi.options.mockResolvedValue(OPTIONS);
  createApi.searchPlaces.mockResolvedValue({ results: [{ key: "1035921", type: "city", name: "Kolkata", detail: "West Bengal, India" }] });
  createApi.estimate.mockResolvedValue({ reach: { lower: 1_200_000, upper: 1_400_000 } });
  createApi.leadForms.mockResolvedValue({ forms: [{ id: "555666777", name: "Website enquiry", status: "ACTIVE", leads: 12 }], warning: null });
  createApi.uploadImage.mockResolvedValue({ hash: "abc123", url: null });
  createApi.create.mockResolvedValue({ campaignId: "120000000009", adSetId: "2", adId: "3" });
  createApi.publish.mockResolvedValue({ campaignId: "120000000009", status: "ACTIVE" });
});

describe("Create ad: rules", () => {
  it("lists what each step still needs, in words", () => {
    expect(stepProblems("goal", EMPTY_DRAFT, null)).toEqual(["Choose what the ad should do.", "Give the campaign a name.", "Choose the Facebook Page."]);
    expect(stepProblems("audience", { ...EMPTY_DRAFT, ageMin: 40, ageMax: 30 }, null)).toEqual(["Add at least one place.", "The youngest age must be below the oldest."]);
    expect(stepProblems("budget", { ...EMPTY_DRAFT, amount: "50" }, 85)).toEqual(["Meta's smallest daily budget for this account is 85."]);
    expect(stepProblems("budget", { ...EMPTY_DRAFT, amount: "5000", budgetKind: "lifetime" }, 85)).toEqual(["A total budget needs an end date."]);
    expect(stepProblems("ad", { ...EMPTY_DRAFT, type: "traffic", image: { hash: "h", url: null, preview: "" }, primaryText: "Hi", link: "yoursite.com" }, null)).toEqual(["Enter the full website address, starting with https://"]);
    expect(stepProblems("ad", { ...EMPTY_DRAFT, type: "boost" }, null)).toEqual(["Choose the post to boost."]);
  });

  it("builds the body the API checks", () => {
    const body = toCreateBody({
      ...EMPTY_DRAFT,
      type: "messages",
      name: " Chats ",
      pageId: "111222333",
      places: [{ key: "1035921", type: "city", name: "Kolkata", detail: "West Bengal", radiusKm: 25 }],
      gender: "2",
      amount: "300",
      placements: "manual",
      platforms: ["instagram"],
      primaryText: "Message us",
      image: { hash: "abc", url: null, preview: "data:" },
      channel: "whatsapp",
      callToAction: "SIGN_UP",
    });
    expect(body).toMatchObject({
      type: "messages",
      name: "Chats",
      budget: { kind: "daily", amount: 300 },
      audience: { places: [{ key: "1035921", type: "city", name: "Kolkata", radiusKm: 25 }], genders: [2] },
      placements: ["instagram"],
      creative: { imageHash: "abc", callToAction: "WHATSAPP_MESSAGE", channel: "whatsapp", leadFormId: null, link: null, postId: null },
    });
  });

  it("shows Create ad in the menu only with the create permission", () => {
    const links = (canCreate: boolean) => facebookGroupsFor(true, true, canCreate).find((g) => g.id === "ads")?.links.map((l) => l.id);
    expect(links(true)).toContain("create-ad");
    expect(links(false)).not.toContain("create-ad");
  });
});

describe("Create ad wizard", () => {
  it("walks the steps, refuses a step with gaps, then saves and publishes", async () => {
    const user = userEvent.setup();
    renderWizard();

    // Next with nothing filled in says what's missing.
    await screen.findByText("What should the ad do?");
    await next(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Give the campaign a name.");

    await fillLeadAd(user);
    expect(await screen.findByText(/ – .* people$/)).toBeInTheDocument();
    expect(createApi.estimate).toHaveBeenCalledWith("acc1", expect.objectContaining({ audience: expect.objectContaining({ ageMin: 18, ageMax: 65 }) }));
    expect(screen.getByText("Kolkata")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Save and publish/ }));
    await screen.findByText("Campaign page");
    expect(createApi.create).toHaveBeenCalledWith(
      "acc1",
      expect.objectContaining({
        type: "lead",
        name: "Diwali leads",
        pageId: "111222333",
        budget: { kind: "daily", amount: 500 },
        audience: expect.objectContaining({ places: [{ key: "1035921", type: "city", name: "Kolkata" }] }),
        creative: expect.objectContaining({ imageHash: "abc123", leadFormId: "555666777", callToAction: "SIGN_UP", primaryText: "Book a free design consultation." }),
      }),
    );
    expect(createApi.publish).toHaveBeenCalledWith("acc1", "120000000009");
    expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining("published"));
  });

  it("stops at the smallest daily budget", async () => {
    const user = userEvent.setup();
    renderWizard();
    await user.click(await screen.findByRole("radio", { name: /Get website visits/ }));
    await user.type(screen.getByLabelText("Campaign name"), "Visits");
    await next(user);
    await user.type(await screen.findByLabelText("Add a place"), "Kol");
    await user.click(await screen.findByRole("option", { name: /Kolkata/ }));
    await next(user);
    await user.type(await screen.findByLabelText(/Amount per day/), "50");
    await next(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("smallest daily budget for this account is 85");
  });

  it("without the publish permission it only saves switched off", async () => {
    perms.list = ["facebook.view", "metaAds.view", "metaAds.create"];
    const user = userEvent.setup();
    renderWizard();
    await fillLeadAd(user);
    expect(screen.queryByRole("button", { name: /Save and publish/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Save switched off/ }));
    await screen.findByText("Campaign page");
    expect(createApi.publish).not.toHaveBeenCalled();
  });

  it("keeps the wizard and says why when Meta refuses the ad", async () => {
    createApi.create.mockRejectedValue({ message: "Meta: the picture has too much text.", code: "META_ERROR" });
    const user = userEvent.setup();
    renderWizard();
    await fillLeadAd(user);
    await user.click(screen.getByRole("button", { name: /Save and publish/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Meta: the picture has too much text."));
    expect(screen.getByText("Check and save")).toBeInTheDocument();
  });

  it("needs the create permission", async () => {
    perms.list = ["facebook.view", "metaAds.view"];
    renderWizard();
    expect(await screen.findByText("You can't create ads")).toBeInTheDocument();
    expect(createApi.options).not.toHaveBeenCalled();
  });
});
