import { describe, expect, it } from "vitest";

import {
  calculateBudgetTotal,
  calculateFirstTouchCac,
  calculateScenario,
  channelPerformance,
  DEFAULT_ASSUMPTIONS,
  historicalMetrics,
} from "@/lib/campusfest-data";

describe("CampusFest source metrics", () => {
  it("preserves the historical external attendance funnel and separate walk-ins", () => {
    expect(historicalMetrics.identifiedExternalPeople).toBe(3_625);
    expect(historicalMetrics.registrations).toBe(2_800);
    expect(historicalMetrics.confirmedRegistrations).toBe(2_500);
    expect(historicalMetrics.registeredVerifiedAttendees).toBe(1_925);
    expect(historicalMetrics.walkInVerifiedAttendees).toBe(125);
    expect(historicalMetrics.totalVerifiedAttendance).toBe(2_050);
  });

  it("uses the workbook's 53.10% registered-attendance acquisition yield", () => {
    expect(historicalMetrics.acquisitionYield).toBeCloseTo(0.531034483, 8);
  });

  it("calculates the workbook's first-touch CAC values from spend and attendees", () => {
    const studentReferrals = channelPerformance.find((item) => item.channel === "Student Referrals");
    const paidSocial = channelPerformance.find((item) => item.channel === "Paid Social");

    expect(studentReferrals).toBeDefined();
    expect(paidSocial).toBeDefined();
    if (!studentReferrals || !paidSocial) return;
    expect(calculateFirstTouchCac(studentReferrals.spend, studentReferrals.attendees)).toBeCloseTo(
      69.09,
      2,
    );
    expect(calculateFirstTouchCac(paidSocial.spend, paidSocial.attendees)).toBeCloseTo(273.53, 2);
  });

  it("recalculates the base scenario to 584 prospects and 291 prospects of headroom", () => {
    const scenario = calculateScenario({
      target: DEFAULT_ASSUMPTIONS.baseTarget,
      recoveryTarget: DEFAULT_ASSUMPTIONS.baseRecovery,
      yieldRate: DEFAULT_ASSUMPTIONS.yieldPercent / 100,
      prospectCeiling: DEFAULT_ASSUMPTIONS.prospectCeiling,
    });

    expect(scenario.acquisitionAttendeesRequired).toBe(310);
    expect(scenario.prospectsRequired).toBe(584);
    expect(scenario.projectedIdentifiedPeople).toBe(4_209);
    expect(scenario.prospectHeadroom).toBe(291);
  });

  it("recalculates the stretch scenario to 754 prospects and 121 prospects of headroom", () => {
    const scenario = calculateScenario({
      target: DEFAULT_ASSUMPTIONS.stretchTarget,
      recoveryTarget: DEFAULT_ASSUMPTIONS.stretchRecovery,
      yieldRate: DEFAULT_ASSUMPTIONS.yieldPercent / 100,
      prospectCeiling: DEFAULT_ASSUMPTIONS.prospectCeiling,
    });

    expect(scenario.acquisitionAttendeesRequired).toBe(400);
    expect(scenario.prospectsRequired).toBe(754);
    expect(scenario.projectedIdentifiedPeople).toBe(4_379);
    expect(scenario.prospectHeadroom).toBe(121);
  });

  it("keeps the three proposed budget components equal to the ₹3,00,000 ceiling", () => {
    expect(calculateBudgetTotal(DEFAULT_ASSUMPTIONS)).toBe(300_000);
  });
});