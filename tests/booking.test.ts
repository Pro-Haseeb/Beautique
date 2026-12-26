import { describe,it,expect } from "vitest";
import { calculateTotals, intervalsOverlap, timeToMinutes, isPastAppointment, isWithinAdvanceWindow, meetsChangePolicy, isTimeWithinWindow, isBreakOverlap } from "../src/lib/booking";

describe("booking calculations",()=>{
 it("detects overlapping intervals and permits touching intervals",()=>{
  const at=new Date("2026-12-30T10:00:00Z"), ae=new Date("2026-12-30T11:00:00Z");
  expect(intervalsOverlap(at,ae,new Date("2026-12-30T10:30:00Z"),new Date("2026-12-30T11:30:00Z"))).toBe(true);
  expect(intervalsOverlap(at,ae,new Date("2026-12-30T11:00:00Z"),new Date("2026-12-30T12:00:00Z"))).toBe(false);
 });
 it("calculates price and duration totals",()=>{
  expect(calculateTotals([{price:6500,durationMin:75},{price:3200,durationMin:60}])).toEqual({price:9700,durationMin:135});
 });
 it("converts HH:mm to minutes",()=>expect(timeToMinutes("13:30")).toBe(810));
 it("rejects past appointments",()=>expect(isPastAppointment(new Date("2026-12-24T10:00:00Z"),new Date("2026-12-25T10:00:00Z"))).toBe(true));
 it("enforces advance booking limits",()=>expect(isWithinAdvanceWindow(new Date("2027-03-30T10:00:00Z"),new Date("2027-01-01T10:00:00Z"))).toBe(true));
 it("enforces 24-hour cancellation/rescheduling policy",()=>expect(meetsChangePolicy(new Date("2026-12-26T10:00:00Z"),new Date("2026-12-25T10:00:00Z"))).toBe(true));
 it("checks business/staff time windows",()=>expect(isTimeWithinWindow(600,645,600,1140)).toBe(true));
 it("detects break overlap",()=>expect(isBreakOverlap(new Date("2026-12-30T13:00:00Z"),new Date("2026-12-30T14:00:00Z"),new Date("2026-12-30T13:30:00Z"),new Date("2026-12-30T14:30:00Z"))).toBe(true));
});
