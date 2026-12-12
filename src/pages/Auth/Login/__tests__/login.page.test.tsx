import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { COOKIES_STORAGE } from "@/constants";
import { server } from "@/test/msw/server";
import { CookieUtils } from "@/utils/cookie-storage.utils";

// Phone picker starts on India here (detection is by time zone).
vi.mock("@/utils/detect-country", () => ({ detectCountry: async () => "IN" }));
import { LoginPage } from "../login.page";

// Guards the login contract that live users depend on:
// POST .../auth/login → result.doc.token → auth cookie → redirect to "/".

const LOGIN_URL = "*/auth/login";
const OTP_REQUEST_URL = "*/auth/login-otp/request";
const OTP_VERIFY_URL = "*/auth/login-otp/verify";

const renderLogin = () =>
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>Dashboard home</p>} />
      </Routes>
    </MemoryRouter>,
  );

const fillAndSubmit = async (email: string, password: string) => {
  const user = userEvent.setup();
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  return user;
};

describe("LoginPage", () => {
  beforeEach(() => {
    CookieUtils.clear();
  });

  it("stores the token and redirects on a successful login", async () => {
    let body: unknown;
    server.use(
      http.post(LOGIN_URL, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          success: true,
          responseStatusCode: 200,
          responseMessage: "User logged in successfully",
          result: { doc: { id: "u1", email: "priya@ananta.in", onboarding: true, token: "jwt-123" } },
        });
      }),
    );

    renderLogin();
    await fillAndSubmit("  Priya@Ananta.in ", "Secret Pass1");

    expect(await screen.findByText("Dashboard home")).toBeInTheDocument();
    expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBe("jwt-123");
    // Email is trimmed but its case is kept (the backend matches email exactly); password is untouched.
    expect(body).toEqual({ email: "Priya@Ananta.in", password: "Secret Pass1" });
  });

  it("shows a clear error and stays on the page for wrong credentials", async () => {
    server.use(
      http.post(LOGIN_URL, () =>
        HttpResponse.json(
          { success: false, responseStatusCode: 401, responseMessage: "Invalid credentials" },
          { status: 401 },
        ),
      ),
    );

    renderLogin();
    await fillAndSubmit("priya@ananta.in", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong password");
    expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBeNull();
    expect(screen.queryByText("Dashboard home")).not.toBeInTheDocument();
  });

  it("explains when the server cannot be reached", async () => {
    server.use(http.post(LOGIN_URL, () => HttpResponse.error()));

    renderLogin();
    await fillAndSubmit("priya@ananta.in", "secret");

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach Kyra");
  });

  it("does not sign in when the response has no token", async () => {
    server.use(
      http.post(LOGIN_URL, () =>
        HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result: { doc: {} } }),
      ),
    );

    renderLogin();
    await fillAndSubmit("priya@ananta.in", "secret");

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBeNull();
  });

  it("validates empty and malformed fields without calling the API", async () => {
    // Any request here fails the test: setup.ts uses onUnhandledRequest: "error".
    renderLogin();
    const user = await fillAndSubmit("", "");

    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "priya@");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(/Enter a valid email/)).toBeInTheDocument();
  });

  it("masks the password and lets the user reveal it", async () => {
    renderLogin();
    const user = userEvent.setup();
    const password = screen.getByLabelText("Password");

    expect(password).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
  });

  it("disables the submit button while signing in", async () => {
    let release!: () => void;
    server.use(
      http.post(LOGIN_URL, async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json({
          success: true,
          responseStatusCode: 200,
          result: { doc: { token: "jwt-123" } },
        });
      }),
    );

    renderLogin();
    await fillAndSubmit("priya@ananta.in", "secret");

    const button = await screen.findByRole("button", { name: /Signing in/ });
    expect(button).toBeDisabled();
    release();
    await waitFor(() => expect(screen.getByText("Dashboard home")).toBeInTheDocument());
  });
  describe("sign in with OTP", () => {
    const ok = (doc: unknown = {}) =>
      HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result: { doc } });

    const goToCodeStep = async () => {
      const user = userEvent.setup();
      renderLogin();
      await user.click(screen.getByRole("button", { name: "Sign in with OTP instead" }));
      // The password form (which also has an "Email" field) animates out first; typing
      // into it while it leaves meant "Send code" never fired (flaky under load).
      await waitFor(() => expect(screen.queryByLabelText("Password")).not.toBeInTheDocument(), { timeout: 3000 });
      await user.type(screen.getByLabelText("Email"), "priya@ananta.in");
      await user.click(screen.getByRole("button", { name: "Send code" }));
      await screen.findByText("Enter your sign-in code", {}, { timeout: 3000 });
      return user;
    };

    it("requests a code, verifies it and signs in", async () => {
      let requestBody: unknown;
      let verifyBody: unknown;
      server.use(
        http.post(OTP_REQUEST_URL, async ({ request }) => {
          requestBody = await request.json();
          return ok();
        }),
        http.post(OTP_VERIFY_URL, async ({ request }) => {
          verifyBody = await request.json();
          return ok({ id: "u1", token: "jwt-otp" });
        }),
      );

      const user = await goToCodeStep();
      const verify = screen.getByRole("button", { name: "Verify and sign in" });
      expect(verify).toBeDisabled();

      await user.type(screen.getByLabelText("Digit 1"), "123456");
      await user.click(screen.getByRole("button", { name: "Verify and sign in" }));

      expect(await screen.findByText("Dashboard home")).toBeInTheDocument();
      expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBe("jwt-otp");
      expect(requestBody).toEqual({ email: "priya@ananta.in" });
      expect(verifyBody).toEqual({ email: "priya@ananta.in", otp: "123456" });
    });

    it("shows an invalid-code error and stays signed out", async () => {
      server.use(
        http.post(OTP_REQUEST_URL, () => ok()),
        http.post(OTP_VERIFY_URL, () =>
          HttpResponse.json(
            { success: false, responseStatusCode: 401, responseMessage: "Invalid code", code: "OTP_INVALID" },
            { status: 401 },
          ),
        ),
      );

      const user = await goToCodeStep();
      await user.type(screen.getByLabelText("Digit 1"), "000000");
      await user.click(screen.getByRole("button", { name: "Verify and sign in" }));

      expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("Invalid code");
      expect(CookieUtils.getItem(COOKIES_STORAGE.auth_token)).toBeNull();
    });

    it("tells the user when the code has expired", async () => {
      server.use(
        http.post(OTP_REQUEST_URL, () => ok()),
        http.post(OTP_VERIFY_URL, () =>
          HttpResponse.json(
            { success: false, responseStatusCode: 400, responseMessage: "Code expired", code: "OTP_EXPIRED" },
            { status: 400 },
          ),
        ),
      );

      const user = await goToCodeStep();
      await user.type(screen.getByLabelText("Digit 1"), "111111");
      await user.click(screen.getByRole("button", { name: "Verify and sign in" }));

      expect(await screen.findByRole("alert", {}, { timeout: 3000 })).toHaveTextContent("Code expired");
      expect(screen.getByRole("button", { name: "Verify and sign in" })).toBeDisabled();
    });

    it("does not call the API when SMS is chosen", async () => {
      const user = userEvent.setup();
      renderLogin();
      await user.click(screen.getByRole("button", { name: "Sign in with OTP instead" }));
      await user.click(await screen.findByRole("radio", { name: "Phone" }));

      // The number is checked first (shared phone rules)…
      await user.click(screen.getByRole("button", { name: "Send code" }));
      expect(await screen.findByText("Enter a phone number.")).toBeInTheDocument();

      // …then SMS explains it isn't available yet.
      await user.type(screen.getByLabelText("Phone"), "9876543210");
      await user.click(screen.getByRole("button", { name: "Send code" }));
      expect(await screen.findByText(/SMS codes aren't available yet/)).toBeInTheDocument();
    });
  });
});
