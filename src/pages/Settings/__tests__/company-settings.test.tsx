import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OrganizationService } from "@/services/organization.service";
import { useAccountAccessStore } from "@/stores/account-access.store";
import CompanySettingsPage, { EMPTY_COMPANY, companyFormFrom, companyPayload, validateCompanyForm } from "../company/CompanySettingsPage";

// Settings › Company details: one form, same rules as onboarding, read-only without organization.edit.

const auth = vi.hoisted(() => ({ permissions: ["*"] as string[] }));
const { toastSuccess, toastApiError, setUser } = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastApiError: vi.fn(), setUser: vi.fn() }));
vi.mock("@/stores", async (orig) => ({
  ...(await orig<object>()),
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { email: "o@x.com", permissions: auth.permissions, organization: { id: "org1", name: "Aarohi" } }, accountId: "w1" }),
  AuthStoreManager: class {
    setUser = setUser;
  },
}));
vi.mock("@/services", async (orig) => ({ ...(await orig<object>()), ToastMessageService: class { success = toastSuccess; error = vi.fn(); apiError = toastApiError; } }));

const ORG = {
  id: "org1",
  name: "Aarohi",
  industry: "",
  website: "https://aarohi.in",
  phone: "9876543210",
  currency: "INR",
  taxId: "",
  privacyPolicy: "",
  terms: "",
  logoUrl: "",
  createdAt: "2026-03-01T00:00:00.000Z",
  address: {},
};

const renderPage = () => render(<MemoryRouter><CompanySettingsPage /></MemoryRouter>);

beforeEach(() => {
  auth.permissions = ["*"];
  toastSuccess.mockClear();
  toastApiError.mockClear();
  setUser.mockClear();
  useAccountAccessStore.setState({ permissions: [] } as never);
  vi.spyOn(OrganizationService.prototype, "getOrganizationDetailsByOrganizationId").mockResolvedValue({ status: 200, data: { doc: ORG } } as never);
});
afterEach(() => vi.restoreAllMocks());

describe("company helpers", () => {
  it("fills the form from the organisation and reads old phone numbers", () => {
    const form = companyFormFrom(ORG as never);
    expect(form.name).toBe("Aarohi");
    expect(form.phone).toBe("+919876543210");
    expect(form.country).toBe("");
    expect(companyFormFrom(null)).toEqual(EMPTY_COMPANY);
  });

  it("checks like onboarding, but industry and size stay optional", () => {
    expect(validateCompanyForm({ ...EMPTY_COMPANY, name: "Aarohi" })).toEqual({});
    const errors = validateCompanyForm({ ...EMPTY_COMPANY, name: " ", website: "not a site", taxId: "123", country: "India" });
    expect(errors.name).toBeTruthy();
    expect(errors.website).toBeTruthy();
    expect(errors.taxId).toMatch(/GSTIN/);
    expect(validateCompanyForm({ ...EMPTY_COMPANY, name: "x".repeat(121) }).name).toMatch(/under 120/);
  });

  it("sends only company fields, with empty ones to clear", () => {
    const body = companyPayload({ ...EMPTY_COMPANY, name: " Aarohi ", taxId: "29abcde1234f1z5", city: " Pune " });
    expect(body.name).toBe("Aarohi");
    expect(body.taxId).toBe("29ABCDE1234F1Z5");
    expect(body.website).toBe("");
    expect(body.address.city).toBe("Pune");
    expect(Object.keys(body)).not.toContain("slug");
    expect(Object.keys(body)).not.toContain("createdBy");
  });
});

describe("Settings › Company details", () => {
  it("loads the company and saves a change", async () => {
    const update = vi.spyOn(OrganizationService.prototype, "updateOrganizationProfile").mockResolvedValue({ status: 200, data: { doc: { ...ORG, name: "Aarohi Retail" } } } as never);
    renderPage();
    const name = await screen.findByLabelText(/Company name/);
    expect(name).toHaveValue("Aarohi");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();

    await userEvent.clear(name);
    await userEvent.type(name, "Aarohi Retail");
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(update).toHaveBeenCalledWith("org1", expect.objectContaining({ name: "Aarohi Retail", phone: "+919876543210", currency: "INR" })));
    expect(toastSuccess).toHaveBeenCalledWith("Company details saved.");
    expect(setUser).toHaveBeenCalledWith(expect.objectContaining({ organization: expect.objectContaining({ name: "Aarohi Retail" }) }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled());
  });

  it("needs a company name and doesn't call the API without one", async () => {
    const update = vi.spyOn(OrganizationService.prototype, "updateOrganizationProfile");
    renderPage();
    await userEvent.clear(await screen.findByLabelText(/Company name/));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter your company name.")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("discards changes", async () => {
    renderPage();
    const name = await screen.findByLabelText(/Company name/);
    await userEvent.type(name, " Ltd");
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(name).toHaveValue("Aarohi");
  });

  it("is read-only without organization.edit", async () => {
    auth.permissions = ["organization.view"];
    renderPage();
    expect(await screen.findByLabelText(/Company name/)).toBeDisabled();
    expect(screen.getByText(/View only/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Upload logo/ })).not.toBeInTheDocument();
  });

  it("shows a retry when the company can't be loaded", async () => {
    vi.spyOn(OrganizationService.prototype, "getOrganizationDetailsByOrganizationId").mockRejectedValueOnce({ message: "down" });
    renderPage();
    expect(await screen.findByText("Couldn't load your company details")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText(/Company name/)).toHaveValue("Aarohi");
  });
});
