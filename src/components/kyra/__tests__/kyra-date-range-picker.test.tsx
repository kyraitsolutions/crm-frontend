import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { KyraDateRangePicker } from "../date-range/kyra-date-range-picker";
import { matchPreset, parseTypedDate, presetRange, rangeLabel, toYmd, type DateRangeValue } from "../date-range/date-range.utils";

// Wednesday 9 Dec 2026, mid-morning.
const NOW = new Date(2026, 11, 9, 10, 0, 0);

describe("date range maths", () => {
  it("builds Google Ads style presets with Monday-first weeks", () => {
    expect(presetRange("today", NOW)).toEqual({ from: "2026-12-09", to: "2026-12-09" });
    expect(presetRange("yesterday", NOW)).toEqual({ from: "2026-12-08", to: "2026-12-08" });
    expect(presetRange("this_week", NOW)).toEqual({ from: "2026-12-07", to: "2026-12-09" });
    expect(presetRange("last_week", NOW)).toEqual({ from: "2026-11-30", to: "2026-12-06" });
    expect(presetRange("7d", NOW)).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(presetRange("14d", NOW)).toEqual({ from: "2026-11-26", to: "2026-12-09" });
    expect(presetRange("this_month", NOW)).toEqual({ from: "2026-12-01", to: "2026-12-09" });
    expect(presetRange("last_month", NOW)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presetRange("90d", NOW)).toEqual({ from: "2026-09-11", to: "2026-12-09" });
  });

  it("recognises a preset and labels ranges compactly", () => {
    expect(matchPreset({ from: "2026-11-10", to: "2026-12-09" }, undefined, NOW)).toBe("30d");
    expect(rangeLabel({ from: "2026-11-30", to: "2026-12-06" }, "Any date", undefined, NOW)).toBe("Last week");
    expect(rangeLabel({ from: "", to: "" }, "Any date", undefined, NOW)).toBe("Any date");
    expect(rangeLabel({ from: "2026-12-02", to: "2026-12-05" }, "Any date", undefined, NOW)).toBe("2 – 5 Dec 2026");
    expect(rangeLabel({ from: "2026-11-20", to: "2026-12-05" }, "Any date", undefined, NOW)).toBe("20 Nov – 5 Dec 2026");
    expect(rangeLabel({ from: "2025-12-20", to: "2026-01-05" }, "Any date", undefined, NOW)).toBe("20 Dec 2025 – 5 Jan 2026");
  });

  it("reads dates the way people type them (day first)", () => {
    expect(toYmd(parseTypedDate("9 Dec 2026", NOW)!)).toBe("2026-12-09");
    expect(toYmd(parseTypedDate("03/12/2026", NOW)!)).toBe("2026-12-03");
    expect(toYmd(parseTypedDate("2026-11-01", NOW)!)).toBe("2026-11-01");
    expect(toYmd(parseTypedDate("5 Nov", NOW)!)).toBe("2026-11-05");
    expect(parseTypedDate("31/02/2026", NOW)).toBeNull();
    expect(parseTypedDate("soon", NOW)).toBeNull();
  });
});

function Harness({ onChange, initial = { from: "", to: "" } }: { onChange: (v: DateRangeValue) => void; initial?: DateRangeValue }) {
  const [value, setValue] = useState(initial);
  return (
    <KyraDateRangePicker
      label="Created date"
      allowClear
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

describe("KyraDateRangePicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("applies a preset only on Apply, and Cancel keeps the old value", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Created date: Any date" }));
    await user.click(screen.getByRole("option", { name: "Last 7 days" }));
    expect(screen.getByText("3 Dec 2026 – 9 Dec 2026 · 7 days")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Created date: Any date" }));
    await user.click(screen.getByRole("option", { name: "Last month" }));
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: "2026-11-01", to: "2026-11-30" });
    expect(screen.getByRole("button", { name: "Created date: Last month" })).toBeInTheDocument();
  });

  it("picks a range on the calendar, in either order, and blocks future days", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole("button", { name: /Created date/ }));

    const apply = screen.getByRole("button", { name: "Apply" });
    expect(screen.getByRole("button", { name: /Thursday 10 December 2026/ })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Friday 4 December 2026/ }));
    expect(apply).toBeDisabled();
    expect(screen.getByText("Now pick an end date")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Tuesday 1 December 2026/ }));
    expect(screen.getByRole("option", { name: "Custom" })).toHaveAttribute("aria-selected", "true");
    await user.click(apply);
    expect(onChange).toHaveBeenLastCalledWith({ from: "2026-12-01", to: "2026-12-04" });
  });

  it("accepts typed dates and clears with Any date or the x button", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={{ from: "2026-12-01", to: "2026-12-04" }} />);

    await user.click(screen.getByRole("button", { name: "Created date: 1 – 4 Dec 2026" }));
    const start = screen.getByLabelText("Start date");
    await user.clear(start);
    await user.type(start, "20/11/2026{Enter}");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: "2026-11-20", to: "2026-12-04" });

    await user.click(screen.getByRole("button", { name: "Clear created date" }));
    expect(onChange).toHaveBeenLastCalledWith({ from: "", to: "" });

    await user.click(screen.getByRole("button", { name: "Created date: Any date" }));
    const list = screen.getByRole("listbox", { name: "Quick ranges" });
    expect(within(list).getByRole("option", { name: "Any date" })).toHaveAttribute("aria-selected", "true");
  });

  it("refuses a range longer than the limit", async () => {
    const user = userEvent.setup();
    render(<KyraDateRangePicker label="Dates" value={{ from: "", to: "" }} onChange={vi.fn()} maxDays={7} />);
    await user.click(screen.getByRole("button", { name: /Dates/ }));
    await user.click(screen.getByRole("option", { name: "Last 14 days" }));
    expect(screen.getByText("Pick 7 days or fewer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  });
});
