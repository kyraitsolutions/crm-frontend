import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { KyraPhoneField } from "@/components/kyra/kyra-phone-field";
import { formatPhone, isPhoneValid, phoneSchema, toE164, validatePhone } from "../phone.utils";

vi.mock("@/utils/detect-country", () => ({ detectCountry: async () => "IN" }));

describe("validatePhone (shared rules for every phone field)", () => {
  it.each([
    ["+919876543210"],
    ["+447911123456"],
    ["+14155552671"],
    ["+61412345678"],
  ])("accepts %s", (value) => {
    expect(validatePhone(value)).toBeUndefined();
    expect(isPhoneValid(value)).toBe(true);
  });

  it("names the country in what's wrong", () => {
    expect(validatePhone("+9198765")).toBe("This phone number is too short for India.");
    expect(validatePhone("+91987654321012345")).toBe("This phone number is too long for India.");
    // +44 is shared (UK, Jersey…): the picked country names it; alone it can't.
    expect(validatePhone("+447911", { country: "GB" })).toBe("This phone number is too short for United Kingdom.");
    expect(validatePhone("+447911")).toBe("This phone number is too short.");
    // Right length, but not a range India uses.
    expect(validatePhone("+9190000000001")).toBe("Enter a valid phone number for India.");
    expect(validatePhone("+9990000000")).toBe("Check the country code of this phone number.");
  });

  it("uses the field's own words", () => {
    expect(validatePhone("+9198765", { label: "WhatsApp number" })).toBe("This WhatsApp number is too short for India.");
  });

  it("empty is fine unless required (a bare +91 counts as empty)", () => {
    expect(validatePhone("")).toBeUndefined();
    expect(validatePhone(undefined)).toBeUndefined();
    expect(validatePhone("+91")).toBeUndefined();
    expect(validatePhone("", { required: true, label: "mobile number" })).toBe("Enter a mobile number.");
    expect(validatePhone("+91", { required: true })).toBe("Enter a phone number.");
  });

  it("phoneSchema gives zod forms the same messages", () => {
    const schema = phoneSchema({ required: true, label: "mobile number" });
    expect(schema.safeParse("+919876543210").success).toBe(true);
    const result = schema.safeParse("+9198765");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("This mobile number is too short for India.");
    expect(schema.safeParse("").error?.issues[0].message).toBe("Enter a mobile number.");
  });

  it("formats stored numbers for display", () => {
    expect(formatPhone("9876543210")).toBe("+91 98765 43210");
    expect(formatPhone("+447911123456")).toBe("+44 7911 123456");
    expect(formatPhone("call me")).toBe("call me");
    expect(toE164("0044 7911 123456")).toBe("+447911123456");
  });
});

describe("KyraPhoneField checks the number when you leave it", () => {
  const Field = ({ label }: { label?: string }) => {
    const [value, setValue] = useState("");
    return (
      <>
        <KyraPhoneField id="p" label="Phone" value={value} onChange={setValue} defaultCountry="IN" validationLabel={label} />
        <button type="button">Next</button>
      </>
    );
  };

  it("shows the country's rule after blur, and clears it once fixed", async () => {
    const user = userEvent.setup();
    render(<Field label="WhatsApp number" />);
    const input = screen.getByLabelText("Phone");

    await user.type(input, "98765");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(); // not while typing

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This WhatsApp number is too short for India.");
    expect(input).toHaveAttribute("aria-invalid", "true");

    await user.type(input, "43210");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("doesn't flag an empty box on blur (forms check required on submit)", async () => {
    const user = userEvent.setup();
    render(<Field />);
    await user.click(screen.getByLabelText("Phone"));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
