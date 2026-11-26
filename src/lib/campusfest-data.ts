export const historicalMetrics = {
  sourceAsOf: "2025-04-20",
  identifiedExternalPeople: 3_625,
  registrations: 2_800,
  confirmedRegistrations: 2_500,
  registeredVerifiedAttendees: 1_925,
  walkInVerifiedAttendees: 125,
  totalVerifiedAttendance: 2_050,
  acquisitionYield: 1_925 / 3_625,
  confirmedShowRate: 1_925 / 2_500,
  historicalNetSpend: 274_000,
};

export const channelPerformance = [
  { channel: "Paid Social", identifiedPeople: 960, spend: 93_000, attendees: 340 },
  { channel: "Creator Partners", identifiedPeople: 490, spend: 59_000, attendees: 175 },
  { channel: "Campus Ambassadors", identifiedPeople: 600, spend: 42_000, attendees: 390 },
  { channel: "College Partnerships", identifiedPeople: 500, spend: 31_000, attendees: 385 },
  { channel: "Student Referrals", identifiedPeople: 410, spend: 19_000, attendees: 275 },
  { channel: "Community Groups", identifiedPeople: 250, spend: 16_000, attendees: 165 },
  { channel: "Organic Search", identifiedPeople: 290, spend: 14_000, attendees: 195 },
] as const;

export const DEFAULT_ASSUMPTIONS = {
  baseTarget: 2_400,
  stretchTarget: 2_500,
  yieldPercent: historicalMetrics.acquisitionYield * 100,
  baseRecovery: 40,
  stretchRecovery: 50,
  prospectCeiling: 4_500,
  marketingBudgetCeiling: 300_000,
  initialExecutionBudget: 165_000,
  contingencyBudget: 25_000,
  conditionalReserve: 110_000,
} as const;

export type PlanningAssumptions = {
  baseTarget: number;
  stretchTarget: number;
  yieldPercent: number;
  baseRecovery: number;
  stretchRecovery: number;
  prospectCeiling: number;
  marketingBudgetCeiling: number;
  initialExecutionBudget: number;
  contingencyBudget: number;
  conditionalReserve: number;
};

export type ScenarioInputs = {
  target: number;
  recoveryTarget: number;
  yieldRate: number;
  prospectCeiling: number;
};

export function calculateScenario({
  target,
  recoveryTarget,
  yieldRate,
  prospectCeiling,
}: ScenarioInputs) {
  const acquisitionAttendeesRequired = Math.max(
    0,
    target - historicalMetrics.totalVerifiedAttendance - recoveryTarget,
  );
  const prospectsRequired =
    acquisitionAttendeesRequired === 0
      ? 0
      : yieldRate > 0
        ? Math.ceil(acquisitionAttendeesRequired / yieldRate)
        : null;
  const projectedIdentifiedPeople =
    prospectsRequired === null
      ? null
      : historicalMetrics.identifiedExternalPeople + prospectsRequired;

  return {
    acquisitionAttendeesRequired,
    prospectsRequired,
    projectedIdentifiedPeople,
    prospectHeadroom:
      projectedIdentifiedPeople === null ? null : prospectCeiling - projectedIdentifiedPeople,
    projectedAttendance:
      historicalMetrics.totalVerifiedAttendance +
      acquisitionAttendeesRequired +
      recoveryTarget,
  };
}

export function calculateBudgetTotal(assumptions: PlanningAssumptions) {
  return (
    assumptions.initialExecutionBudget +
    assumptions.contingencyBudget +
    assumptions.conditionalReserve
  );
}

export function calculateFirstTouchCac(spend: number, attendees: number) {
  return attendees > 0 ? spend / attendees : null;
}