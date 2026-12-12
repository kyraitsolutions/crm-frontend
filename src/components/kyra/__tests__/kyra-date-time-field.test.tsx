import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { KyraDateTimeField, KyraTimeField, parseHm, parseLocalDateTime, toHm, toLocalDate, toLocalDateTime } from "../date-time/kyra-date-time-field";

describe("local date strings", () => {
  it("round-trips the strings forms keep", () => {
    expect(parseLocalDateTime("2026-12-11T15:30")).toEqual(new Date(2026, 11, 11, 15, 30));
    expect(parseLocalDateTime("2026-12-11")).toEqual(new Date(2026, 11, 11, 0, 0));
    expect(parseLocalDateTime("")).toBeNull();
    expect(parseLocalDateTime(undefined)).toBeNull();
    expect(toLocalDateTime(new Date(2026, 0, 5, 9, 5))).toBe("2026-01-05T09:05");
    expect(toLocalDate(new Date(2026, 0, 5, 9, 5))).toBe("2026-01-05");
    expect(toLocalDateTime(null)).toBe("");
  });

  it("parses and writes HH:mm", () => {
    expect(parseHm("18:45")).toEqual({ h: 18, m: 45 });
    expect(parseHm("", "22:00")).toEqual({ h: 22, m: 0 });
    expect(parseHm("junk")).toEqual({ h: 9, m: 0 });
    expect(toHm(7, 5)).toBe("07:05");
  });
});

function DateHarness({ showTime = true }: { showTime?: boolean }) {
  const [value, setValue] = useState<Date | null>(null);
  return (
    <>
      <KyraDateTimeField label="Send at" value={value} onChange={setValue} showTime={showTime} min={new Date(2026, 11, 9, 8, 0)} allowClear />
      <output data-testid="out">{showTime ? toLocalDateTime(value) : toLocalDate(value)}</output>
    </>
  );
}

describe("KyraDateTimeField", () => {
  it("opens the calendar, picks a day and time, and clears", async () => {
    const user = userEvent.setup();
    render(<DateHarness />);
    await user.click(screen.getByRole("button", { name: "Send at" }));
    await user.click(screen.getByRole("button", { name: /Friday 11 December 2026/ }));
    await user.click(screen.getByRole("button", { name: "3:00 PM" }));
    expect(screen.getByTestId("out").textContent).toBe("2026-12-11T15:00");
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: /Send at: 11 Dec 2026, 3:00 PM/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear send at" }));
    expect(screen.getByTestId("out").textContent).toBe("");
  });

  it("date only: no time controls, closes on pick", async () => {
    const user = userEvent.setup();
    render(<DateHarness showTime={false} />);
    await user.click(screen.getByRole("button", { name: "Send at" }));
    expect(screen.queryByRole("spinbutton", { name: "Hour" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Monday 14 December 2026/ }));
    expect(screen.getByTestId("out").textContent).toBe("2026-12-14");
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });
});

function TimeHarness() {
  const [value, setValue] = useState("09:00");
  return (
    <>
      <KyraTimeField label="Mon opens at" value={value} onChange={setValue} />
      <output data-testid="out">{value}</output>
    </>
  );
}

describe("KyraTimeField", () => {
  it("steps hours and minutes and flips AM/PM, keeping HH:mm", async () => {
    const user = userEvent.setup();
    render(<TimeHarness />);
    await user.click(screen.getByRole("button", { name: "Mon opens at: 9:00 AM" }));
    await user.click(screen.getByRole("button", { name: "Hour up" }));
    expect(screen.getByTestId("out").textContent).toBe("10:00");
    await user.click(screen.getByRole("button", { name: "Minute up" }));
    expect(screen.getByTestId("out").textContent).toBe("10:15");
    await user.click(screen.getByRole("radio", { name: "PM" }));
    expect(screen.getByTestId("out").textContent).toBe("22:15");
  });
});
