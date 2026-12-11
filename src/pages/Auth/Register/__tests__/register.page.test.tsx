import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { COOKIES_STORAGE } from "@/constants";
import { server } from "@/test/msw/server";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import { Register } from "../register.page";

// Guards the sign-up contract:
// POST .../auth/register { firstName, lastName, email, phone?, password } → result.doc.token → cookie → "/".

// The phone picker starts on the visitor's country (time zone); fix it to India here.
vi.mock("@/utils/detect-country", () => ({ detectCountry: async () => "IN" }));

const REGISTER_URL = "*/auth/register";
const STRONG = "Kyra#2026pass";

const renderRegister = () =>
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/" element={<p>Dashboard home</p>} />
        <Route path="/login" element={<p>Sign in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const fillForm = async (overrides: Partial<Record<string, string>> = {}, agree = true) => {
  const user = userEvent.setup({ delay: null }); // no pause between keys: these forms are long
  const values = {
    "First name": "Priya",
    "Last name": "Sharma",
    "Work email": "  Priya@Aarohi.in ",
    Phone: "98765 43210", // the picker supplies +91
    Password: STRONG,
    "Confirm password": STRONG,
    ...overrides,
  };
  // One paste per field instead of a keystroke per character: same result for these
  // checks, and ~60 re-renders fewer (the per-key typing timed out on a busy full run).
  for (const [label, value] of Object.entries(values)) {
    if (!value) continue;
    await user.click(screen.getByLabelText(label));
    await user.paste(value);
  }
  if (agree) await user.click(screen.getByRole("checkbox", { name: /agree to the terms/i }));
  await user.click(screen.getByRole("button", { name: "Create account" }));
  return user;
};

describe("Register page", () => {
  beforeEach(() => {
    CookieUtils.clear();
  });

  it("creates the account, stores the token and redirects", async () => {
    let body: unknown;
    server.use(
      http.post(REGISTER_URL, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            success: true,
            responseStatusCode: 201,
            responseMessage: "User registered successfully",
            result: { doc: { id: "u1", email: "priya@aarohi.in", onboarding: false, token: "jwt-new" } },
          },
          { status: 201 },
        );
      }),
    );

    renderRegister();
    await fillForm();

    expect(await screen.findByText("Dashboard home")).toBeInTheDocument();
    expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBe("jwt-new");
    expect(body).toEqual({
      firstName: "Priya",
      lastName: "Sharma",
      email: "priya@aarohi.in",
      phone: "+919876543210",
      password: STRONG,
    });
  });

  it("does not call the API when the password is weak or terms are not accepted", async () => {
    let called = false;
    server.use(
      http.post(REGISTER_URL, () => {
        called = true;
        return HttpResponse.json({});
      }),
    );

    renderRegister();
    await fillForm({ Password: "short", "Confirm password": "short" }, false);

    expect(await screen.findByText("Your password doesn't meet all the rules below.")).toBeInTheDocument();
    expect(screen.getByText("Agree to the Terms and Privacy Policy to continue.")).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it("offers sign in when the email is already registered", async () => {
    server.use(
      http.post(REGISTER_URL, () =>
        HttpResponse.json(
          {
            success: false,
            responseStatusCode: 409,
            responseMessage: "An account with this email already exists",
            code: "EMAIL_ALREADY_REGISTERED",
          },
          { status: 409 },
        ),
      ),
    );

    const user = (renderRegister(), await fillForm());

    expect(await screen.findByText("You already have an account")).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Go to sign in" }));
    expect(await screen.findByText("Sign in page")).toBeInTheDocument();
  });
});
