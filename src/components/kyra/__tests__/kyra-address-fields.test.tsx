import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { server } from "@/test/msw/server";
import { validatePostalCode } from "@/utils/address.utils";
import { KyraAddressFields, validateAddress, verifyPostalCode, type TAddress } from "../kyra-address-fields";

const ok = (result: unknown) => HttpResponse.json({ success: true, responseStatusCode: 200, responseMessage: "ok", result });
const empty: TAddress = { country: "India", state: "", city: "", line1: "", line2: "", pincode: "" };

const citiesFor = (state: string | null) => (state === "WB" ? ["Darjeeling", "Kolkata", "Siliguri"] : state === "KA" ? ["Bengaluru", "Mysuru"] : []);
const lookups: Record<string, unknown> = {
  "700001": { status: "found", valid: true, places: [{ city: "Kolkata", state: "West Bengal", stateCode: "WB" }] },
  "560001": { status: "found", valid: true, places: [{ city: "Bangalore", state: "Karnataka", stateCode: "KA" }] },
  "799999": { status: "not_found", valid: false, places: [] },
};

const geo = (seen: string[] = []) =>
  server.use(
    http.get("*/geo/cities", ({ request }) => {
      const url = new URL(request.url);
      seen.push(`${url.searchParams.get("country")}:${url.searchParams.get("state")}`);
      return ok({ docs: citiesFor(url.searchParams.get("state")) });
    }),
    http.get("*/geo/postal-code", ({ request }) => {
      const url = new URL(request.url);
      const result = lookups[url.searchParams.get("code") ?? ""] as { status: string; places: { stateCode: string }[] } | undefined;
      if (!result) return HttpResponse.json({}, { status: 503 });
      const state = url.searchParams.get("state");
      const stateMatches = state && result.status === "found" ? result.places.some((p) => p.stateCode === state) : undefined;
      return ok({ ...result, stateMatches });
    }),
  );

const Form = ({ initial = empty, onValue }: { initial?: TAddress; onValue?: (value: TAddress) => void }) => {
  const [value, setValue] = useState(initial);
  return (
    <>
      <KyraAddressFields
        value={value}
        errors={validateAddress(value)}
        onChange={(patch) =>
          setValue((current) => {
            const next = { ...current, ...patch };
            onValue?.(next);
            return next;
          })
        }
      />
      <button type="button">Next</button>
    </>
  );
};

const pick = async (user: ReturnType<typeof userEvent.setup>, field: string, option: string) => {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
};

describe("KyraAddressFields: country → state → city → address → PIN", () => {
  it("fields come in that order, each list following the one before", async () => {
    const seen: string[] = [];
    geo(seen);
    const user = userEvent.setup();
    render(<Form />);

    const labels = [...document.querySelectorAll("label")].map((l) => l.textContent?.replace(/\(optional\)/, "").trim());
    expect(labels).toEqual(["Country", "State", "City", "Address line 1", "Address line 2", "PIN code"]);

    const city = screen.getByRole("combobox", { name: "City" });
    expect(city).toBeDisabled();
    expect(city).toHaveTextContent("Select a state first");

    await pick(user, "State", "West Bengal");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "City" })).toBeEnabled());
    expect(seen).toEqual(["IN:WB"]);
    await pick(user, "City", "Kolkata");
    expect(screen.getByRole("combobox", { name: "City" })).toHaveTextContent("Kolkata");

    // A new state clears the city and loads its own list.
    await pick(user, "State", "Karnataka");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "City" })).toHaveTextContent("Select city"));
    await user.click(screen.getByRole("combobox", { name: "City" }));
    expect(await screen.findByRole("option", { name: "Bengaluru" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Kolkata" })).not.toBeInTheDocument();
  });

  it("keeps a town that isn't listed", async () => {
    geo();
    const user = userEvent.setup();
    let latest = empty;
    render(<Form initial={{ ...empty, state: "West Bengal" }} onValue={(v) => (latest = v)} />);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "City" })).toBeEnabled());
    await user.click(screen.getByRole("combobox", { name: "City" }));
    await user.type(screen.getByPlaceholderText("Search city…"), "Kalimpong");
    await user.click(screen.getByRole("option", { name: "Use “Kalimpong”" }));
    expect(latest.city).toBe("Kalimpong");
    expect(screen.getByRole("combobox", { name: "City" })).toHaveTextContent("Kalimpong");
  });

  it("a new country clears state, city and PIN; no postal code field where there are none", async () => {
    geo();
    const user = userEvent.setup();
    let latest = empty;
    render(<Form initial={{ ...empty, state: "West Bengal", city: "Kolkata", pincode: "700001" }} onValue={(v) => (latest = v)} />);
    await pick(user, "Country", "United Arab Emirates");
    expect(latest).toMatchObject({ country: "United Arab Emirates", state: "", city: "", pincode: "" });
    expect(screen.queryByLabelText(/PIN code|postal code/i)).not.toBeInTheDocument();

    await pick(user, "Country", "United States");
    expect(screen.getByLabelText(/ZIP code/)).toBeInTheDocument();
  });

  it("checks the PIN format for the country", async () => {
    geo();
    const user = userEvent.setup();
    render(<Form />);
    await user.type(screen.getByLabelText(/PIN code/), "In deserun");
    expect(screen.getByText("Enter a valid PIN code for India.")).toBeInTheDocument();
    expect(validatePostalCode("060001", "IN")).toBe("Enter a valid PIN code for India.");
    expect(validatePostalCode("SW1A 1AA", "GB")).toBeUndefined();
    expect(validatePostalCode("9410", "US")).toBe("Enter a valid ZIP code for United States.");
  });

  it("looks the PIN up when you leave it: shows where it is, or says it's in another state", async () => {
    geo();
    const user = userEvent.setup();
    render(<Form initial={{ ...empty, state: "West Bengal" }} />);
    await user.type(screen.getByLabelText(/PIN code/), "700001");
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Kolkata, West Bengal")).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/PIN code/));
    await user.type(screen.getByLabelText(/PIN code/), "560001");
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("This PIN code is in Karnataka, not West Bengal. Check the state or the PIN code.")).toBeInTheDocument();
    expect(screen.getByLabelText(/PIN code/)).toHaveAttribute("aria-invalid", "true");

    // Fixing the state clears it.
    await pick(user, "State", "Karnataka");
    expect(await screen.findByText("Bangalore, Karnataka")).toBeInTheDocument();
  });

  it("an unknown PIN only warns", async () => {
    geo();
    const user = userEvent.setup();
    render(<Form initial={{ ...empty, state: "West Bengal" }} />);
    await user.type(screen.getByLabelText(/PIN code/), "799999");
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("We couldn't find this PIN code. Check it before you continue.")).toBeInTheDocument();
    expect(screen.getByLabelText(/PIN code/)).not.toHaveAttribute("aria-invalid");
  });

  it("verifyPostalCode blocks only a definite other-state PIN", async () => {
    geo();
    expect(await verifyPostalCode({ ...empty, state: "West Bengal", pincode: "560001" })).toBe(
      "This PIN code is in Karnataka, not West Bengal. Check the state or the PIN code.",
    );
    expect(await verifyPostalCode({ ...empty, state: "West Bengal", pincode: "700001" })).toBeUndefined();
    expect(await verifyPostalCode({ ...empty, state: "West Bengal", pincode: "799999" })).toBeUndefined(); // not found: warn only
    expect(await verifyPostalCode({ ...empty, state: "West Bengal", pincode: "700002" })).toBeUndefined(); // lookup down
    expect(await verifyPostalCode({ ...empty, pincode: "12" })).toBeUndefined(); // format is validateAddress's job
  });

  it("a state from an old draft that isn't the country's is flagged", () => {
    expect(validateAddress({ ...empty, state: "Bengal West" }).state).toBe("Choose a state in India.");
    expect(validateAddress({ ...empty, state: "West Bengal" }).state).toBeUndefined();
  });
});
