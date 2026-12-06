import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { KyraPhoneField, toE164, type TPhoneParts } from "../kyra-phone-field";
import { KyraSelectField } from "../kyra-select";

// Visitor's country from the time zone: pretend it's the UK.
vi.mock("@/utils/detect-country", () => ({ detectCountry: async () => "GB" }));

const FRUITS = ["Apple", "Banana", "Cherry", "Mango", "Papaya"].map((name) => ({ value: name.toLowerCase(), label: name }));

const Select = ({ options = FRUITS }: { options?: typeof FRUITS }) => {
  const [value, setValue] = useState("");
  return <KyraSelectField id="fruit" label="Fruit" placeholder="Pick a fruit" options={options} value={value} onValueChange={setValue} />;
};

describe("KyraSelectField", () => {
  it("searches when there are more than 3 options", async () => {
    const user = userEvent.setup();
    render(<Select />);
    const trigger = screen.getByLabelText("Fruit");
    expect(trigger).toHaveTextContent("Pick a fruit");

    await user.click(trigger);
    const search = await screen.findByPlaceholderText("Search fruit…");
    await user.type(search, "man");
    expect(screen.getByRole("option", { name: "Mango" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Apple" })).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(trigger).toHaveTextContent("Mango");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("is a plain list with 3 options or fewer, and works from the keyboard", async () => {
    const user = userEvent.setup();
    render(<Select options={FRUITS.slice(0, 3)} />);
    const trigger = screen.getByLabelText("Fruit");
    trigger.focus();
    await user.keyboard("{ArrowDown}");

    expect(await screen.findByRole("option", { name: "Apple" })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Search fruit…")).not.toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(trigger).toHaveTextContent("Banana");
  });

  it("shows 'No matches' and closes with Escape", async () => {
    const user = userEvent.setup();
    render(<Select />);
    await user.click(screen.getByLabelText("Fruit"));
    await user.type(await screen.findByPlaceholderText("Search fruit…"), "zzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByLabelText("Fruit")).toHaveAttribute("aria-expanded", "false");
  });
});

const Phone = ({ initial = "", defaultCountry }: { initial?: string; defaultCountry?: string }) => {
  const [value, setValue] = useState(initial);
  return (
    <>
      <KyraPhoneField id="phone" label="Phone" value={value} onChange={setValue} defaultCountry={defaultCountry} />
      <output data-testid="value">{value}</output>
    </>
  );
};

describe("KyraPhoneField", () => {
  it("formats for the default country and returns E.164", async () => {
    const user = userEvent.setup();
    render(<Phone defaultCountry="IN" />);
    expect(screen.getByRole("combobox", { name: /Country code, India/ })).toHaveTextContent("+91");
    await user.type(screen.getByLabelText("Phone"), "9876543210");
    expect(screen.getByTestId("value")).toHaveTextContent("+919876543210");
    expect(screen.getByLabelText("Phone")).toHaveValue("98765 43210");
  });

  it("shows a saved number without a leading 0 when the step is opened again", () => {
    render(<Phone initial="+918820445101" />);
    expect(screen.getByLabelText("Phone")).toHaveValue("88204 45101"); // national format would be "088204 45101"
  });

  it("finds a country by calling code and keeps the digits already typed", async () => {
    const user = userEvent.setup();
    render(<Phone initial="+919876543210" />);
    await user.click(screen.getByRole("combobox", { name: /Country code/ }));
    await user.type(await screen.findByPlaceholderText("Search country or code…"), "+971");
    await user.click(screen.getByRole("option", { name: /United Arab Emirates/ }));
    expect(screen.getByTestId("value")).toHaveTextContent("+9719876543210");
    expect(screen.getByRole("combobox", { name: /Country code/ })).toHaveTextContent("+971");
  });

  it("takes the country from an existing number over the default", () => {
    render(<Phone initial="+14155550100" defaultCountry="IN" />);
    expect(screen.getByRole("combobox", { name: /Country code, United States/ })).toBeInTheDocument();
  });
});

describe("KyraPhoneField country", () => {
  it("starts on the detected country when the form doesn't set one, and reports the parts", async () => {
    const user = userEvent.setup();
    const changes: TPhoneParts[] = [];
    const Field = () => {
      const [value, setValue] = useState("");
      return (
        <KyraPhoneField
          id="p"
          label="Phone"
          value={value}
          onChange={(next, parts) => {
            setValue(next);
            changes.push(parts);
          }}
        />
      );
    };
    render(<Field />);
    expect(await screen.findByRole("combobox", { name: /Country code, United Kingdom/ })).toHaveTextContent("+44");
    await user.type(screen.getByLabelText("Phone"), "7911123456");
    expect(changes.at(-1)).toEqual({ country: "GB", callingCode: "+44", nationalNumber: "7911123456" });
  });

  it("follows the country of a number loaded later (edit forms)", async () => {
    const Field = ({ value }: { value: string }) => <KyraPhoneField id="p" label="Phone" value={value} onChange={() => {}} />;
    const { rerender } = render(<Field value="" />);
    rerender(<Field value="+14155552671" />);
    expect(await screen.findByRole("combobox", { name: /Country code, United States/ })).toHaveTextContent("+1");
  });
});

describe("toE164", () => {
  it.each([
    ["+91 98765 43210", "+919876543210"],
    ["+447911123456", "+447911123456"],
    ["9876543210", "+919876543210"], // national, India by default
    ["919876543210", "+919876543210"], // code without "+"
    ["09876543210", "+919876543210"], // trunk 0
    ["", ""],
    [null, ""],
    ["abc", ""],
    ["12", ""],
  ])("%s → %s", (input, expected) => {
    expect(toE164(input)).toBe(expected);
  });

  it("reads national numbers for another country", () => {
    expect(toE164("7911 123456", "GB")).toBe("+447911123456");
  });
});
