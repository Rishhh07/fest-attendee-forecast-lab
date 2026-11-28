import { describe, expect, it } from "vitest";

import { buildGrowthContext } from "@/lib/growth-ai";
import {
  ACTIVE_GROWTH_DATASET,
  APPROVED_BUDGET_PLAN,
  calculateChannelMixPlan,
  calculateBudgetTotal,
  calculateFirstTouchCac,
  calculateScenario,
  DEFAULT_GROWTH_DATASET,
  channelPerformance,
  channelTotals,
  DEFAULT_ASSUMPTIONS,
  DEFAULT_CHANNEL_MIX,
  funnelConversionRates,
  getChannelTotals,
  getFunnelConversionRates,
  getGrowthCopilotAnswer,
  getHistoricalMetrics,
  historicalMetrics,
  unassignedChannelIdentifiedPeople,
  type GrowthDataset,
} from "@/lib/campusfest-data";

const syntheticDataset: GrowthDataset = {
  ...DEFAULT_GROWTH_DATASET,
  id: "synthetic-growth-dataset",
  metadata: {
    ...DEFAULT_GROWTH_DATASET.metadata,
    eventName: "Synthetic Festival",
    sourceName: "Synthetic source",
    version: "v1",
    displayName: "Synthetic v1",
    reportingPeriod: {
      ...DEFAULT_GROWTH_DATASET.metadata.reportingPeriod,
      endDate: "2026-01-31",
    },
  },
  historicalFunnel: {
    identifiedExternalPeople: 100,
    registrations: 80,
    confirmedRegistrations: 60,
    registeredVerifiedAttendees: 30,
    walkInVerifiedAttendees: 5,
    totalVerifiedAttendance: 35,
  },
  historicalNetSpend: 600,
  channels: [{ channel: "Test Channel", identifiedPeople: 80, spend: 600, attendees: 30 }],
  dataQuality: {
    attendeeLevelRowsIncluded: false,
    attributionMethod: "first-touch",
    knownIssues: [],
  },
};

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

  it("keeps channel totals separate from the funnel and defines funnel conversion rates", () => {
    expect(channelTotals).toEqual({ identifiedPeople: 3_500, spend: 274_000, attendees: 1_925 });
    expect(unassignedChannelIdentifiedPeople).toBe(125);
    expect(funnelConversionRates.identifiedToRegistration).toBeCloseTo(0.77241379, 7);
    expect(funnelConversionRates.registrationToConfirmed).toBeCloseTo(0.89285714, 7);
    expect(funnelConversionRates.confirmedToAttendance).toBeCloseTo(0.77, 7);
  });

  it("calculates the workbook's first-touch CAC values from spend and attendees", () => {
    const studentReferrals = channelPerformance.find(
      (item) => item.channel === "Student Referrals",
    );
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
      dataset: ACTIVE_GROWTH_DATASET,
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
      dataset: ACTIVE_GROWTH_DATASET,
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

  it("keeps acquisition, recovery, execution and reserve amounts distinct in the approved plan", () => {
    expect(APPROVED_BUDGET_PLAN).toEqual({
      acquisitionAllocationInr: 145_000,
      attendanceRecoveryAllocationInr: 20_000,
      initialExecutionBudgetInr: 165_000,
      contingencyReserveInr: 25_000,
      conditionalScaleUpReserveInr: 110_000,
      conditionalScaleUpReserveIsUpfront: false,
      totalBudgetCeilingInr: 300_000,
    });
    expect(
      APPROVED_BUDGET_PLAN.acquisitionAllocationInr +
        APPROVED_BUDGET_PLAN.attendanceRecoveryAllocationInr,
    ).toBe(APPROVED_BUDGET_PLAN.initialExecutionBudgetInr);
    expect(
      APPROVED_BUDGET_PLAN.initialExecutionBudgetInr +
        APPROVED_BUDGET_PLAN.contingencyReserveInr +
        APPROVED_BUDGET_PLAN.conditionalScaleUpReserveInr,
    ).toBe(APPROVED_BUDGET_PLAN.totalBudgetCeilingInr);
    expect(DEFAULT_ASSUMPTIONS.baseRecovery).toBe(40);
  });

  it("allocates every required attendee across a normalized editable strategy mix", () => {
    const allocation = calculateChannelMixPlan(101, DEFAULT_CHANNEL_MIX);

    expect(allocation.reduce((total, item) => total + item.attendees, 0)).toBe(101);
    expect(allocation.map((item) => item.attendees)).toEqual([36, 30, 20, 15]);
  });

  it("answers planning questions from current assumptions rather than fixed copy", () => {
    const answer = getGrowthCopilotAnswer(
      ACTIVE_GROWTH_DATASET,
      "What does the base target require?",
      { ...DEFAULT_ASSUMPTIONS, yieldPercent: 100 },
      [],
      [],
    );

    expect(answer).toContain("310 prospects");
    expect(answer).toContain("100.00% acquisition yield");
  });

  it("reports actual task and experiment states without inventing results", () => {
    const taskAnswer = getGrowthCopilotAnswer(
      ACTIVE_GROWTH_DATASET,
      "How many tasks are open?",
      DEFAULT_ASSUMPTIONS,
      [
        {
          id: "task-1",
          title: "Verify partner list",
          owner: "",
          priority: "Medium",
          status: "Todo",
          dueDate: "",
        },
      ],
      [],
    );
    const experimentAnswer = getGrowthCopilotAnswer(
      ACTIVE_GROWTH_DATASET,
      "What are the experiments?",
      DEFAULT_ASSUMPTIONS,
      [],
      [
        {
          id: "experiment-1",
          name: "Reminder timing",
          hypothesis: "Earlier reminders may improve show rate",
          metric: "Verified attendance",
          owner: "",
          status: "Running",
          outcome: "",
        },
      ],
    );

    expect(taskAnswer).toContain("1 open task");
    expect(taskAnswer).toContain("Verify partner list");
    expect(experimentAnswer).toContain("1 planned or running experiments");
    expect(experimentAnswer).toContain("No experiment results are recorded yet");
  });

  it("calculates funnel, channel, CAC, and forecast outputs from a second dataset", () => {
    const metrics = getHistoricalMetrics(syntheticDataset);
    const funnel = getFunnelConversionRates(syntheticDataset);
    const totals = getChannelTotals(syntheticDataset);
    const scenario = calculateScenario({
      dataset: syntheticDataset,
      target: 100,
      recoveryTarget: 5,
      yieldRate: 0.3,
      prospectCeiling: 500,
    });

    expect(metrics.acquisitionYield).toBe(0.3);
    expect(metrics.confirmedShowRate).toBe(0.5);
    expect(metrics.totalVerifiedAttendance).toBe(35);
    expect(funnel).toEqual({
      identifiedToRegistration: 0.8,
      registrationToConfirmed: 0.75,
      confirmedToAttendance: 0.5,
    });
    expect(totals).toEqual({ identifiedPeople: 80, spend: 600, attendees: 30 });
    expect(calculateFirstTouchCac(600, 30)).toBe(20);
    expect(scenario).toEqual({
      acquisitionAttendeesRequired: 60,
      prospectsRequired: 200,
      projectedIdentifiedPeople: 300,
      prospectHeadroom: 200,
      projectedAttendance: 100,
    });
  });

  it("builds Copilot context from the same supplied dataset", () => {
    const context = buildGrowthContext({
      dataset: syntheticDataset,
      assumptions: DEFAULT_ASSUMPTIONS,
      tasks: [],
      experiments: [],
      channelMix: DEFAULT_CHANNEL_MIX,
    });

    expect(context.metadata).toEqual(syntheticDataset.metadata);
    expect(context.dataQuality).toEqual(syntheticDataset.dataQuality);
    expect(context.historical.totalVerifiedAttendance).toBe(35);
    expect(context.channelPerformance).toEqual(syntheticDataset.channels);
    expect(context.channelTotals.spend).toBe(600);
    expect(context.budget.historicalNetSpend).toBe(600);
    expect(context.approvedBudgetPlan).toEqual(APPROVED_BUDGET_PLAN);
    expect(context.prioritisation).toEqual({ status: "not_provided", scores: null });
    expect(context.strategyPlan.acquisitionAllocationBasis).toBe(
      "required incremental acquisition attendees",
    );
    expect(
      context.strategyPlan.acquisitionChannelMix.reduce(
        (total, item) => total + item.acquisitionAttendees,
        0,
      ),
    ).toBe(context.targets.base.acquisitionAttendeesRequired);
    expect(
      context.strategyPlan.acquisitionChannelMix.map(
        (item) => item.acquisitionAttendeeSharePercent,
      ),
    ).toEqual([35, 30, 20, 15]);
  });

  it("exposes the default dataset through the active shared data layer", () => {
    expect(ACTIVE_GROWTH_DATASET).toBe(DEFAULT_GROWTH_DATASET);
    expect(getHistoricalMetrics(ACTIVE_GROWTH_DATASET)).toEqual(historicalMetrics);
  });
});
