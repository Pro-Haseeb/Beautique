import { describe, expect, it } from "vitest";
import { fitsSalonSchedule, isDatabaseConflict, localDate, overlaps } from "../src/lib/scheduling-rules";

const settings = {
  openTime: "11:00",
  closeTime: "23:00",
  workingDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
  weeklyHolidays: ["SUNDAY"],
  specialClosureDates: ["2027-01-01"],
  slotIntervalMin: 30,
};

describe("salon scheduling", () => {
  it("uses Asia/Karachi for local appointment times", () => {
    expect(localDate("2026-12-30", "11:00").toISOString()).toBe("2026-12-30T06:00:00.000Z");
  });

  it("allows a complete duration through closing but not beyond it", () => {
    const lastValidStart = localDate("2026-12-30", "22:00");
    const tooLateStart = localDate("2026-12-30", "22:30");
    expect(fitsSalonSchedule("2026-12-30", lastValidStart, 60, settings)).toBe(true);
    expect(fitsSalonSchedule("2026-12-30", tooLateStart, 60, settings)).toBe(false);
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "21:00"), 120, settings)).toBe(true);
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "21:30"), 120, settings)).toBe(false);
  });

  it("uses each salon's own opening and closing times", () => {
    const otherSalonSettings = { ...settings, openTime: "09:00", closeTime: "18:00" };
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "09:00"), 60, otherSalonSettings)).toBe(true);
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "18:00"), 30, otherSalonSettings)).toBe(false);
  });

  it("rejects non-working days, closures, and times off the configured interval", () => {
    expect(fitsSalonSchedule("2027-01-03", localDate("2027-01-03", "11:00"), 30, settings)).toBe(false);
    expect(fitsSalonSchedule("2027-01-01", localDate("2027-01-01", "11:00"), 30, settings)).toBe(false);
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "11:15"), 30, settings)).toBe(false);
    expect(fitsSalonSchedule("2026-12-30", localDate("2026-12-30", "11:00"), 30, { ...settings, slotIntervalMin: 0 })).toBe(false);
  });

  it("detects partial overlaps and applies the configured buffer", () => {
    const existingStart = localDate("2026-12-30", "12:00");
    const existingEnd = localDate("2026-12-30", "13:00");
    expect(overlaps(localDate("2026-12-30", "12:45"), localDate("2026-12-30", "13:30"), existingStart, existingEnd)).toBe(true);
    expect(overlaps(localDate("2026-12-30", "13:05"), localDate("2026-12-30", "14:00"), existingStart, existingEnd, 10)).toBe(true);
    expect(overlaps(localDate("2026-12-30", "13:10"), localDate("2026-12-30", "14:00"), existingStart, existingEnd, 10)).toBe(false);
  });

  it("identifies database transaction conflicts for HTTP 409 handling", () => {
    expect(isDatabaseConflict(Object.assign(new Error("conflict"), { code: "P2034" }))).toBe(true);
    expect(isDatabaseConflict(Object.assign(new Error("duplicate"), { code: "P2002" }))).toBe(true);
    expect(isDatabaseConflict(new Error("unrelated"))).toBe(false);
  });
});
