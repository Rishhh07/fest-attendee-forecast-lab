export type HistoricalFunnelMetrics = {
  identifiedExternalPeople: number;
  registrations: number;
  confirmedRegistrations: number;
  registeredVerifiedAttendees: number;
  walkInVerifiedAttendees: number;
  totalVerifiedAttendance: number;
};

export type ChannelPerformance = {
  channel: string;
  identifiedPeople: number;
  spend: number;
  attendees: number;
};

export type GrowthDataset = {
  id: string;
  metadata: {
    eventName: string;
    sourceName: string;
    version: string;
    displayName: string;
    sourceLabel: string;
    currency: "INR";
    reportingPeriod: {
      endDate: string;
      timezone: string;
      description: string;
    };
  };
  historicalFunnel: HistoricalFunnelMetrics;
  historicalNetSpend: number;
  channels: readonly ChannelPerformance[];
  dataQuality: {
    attendeeLevelRowsIncluded: boolean;
    attributionMethod: string;
    knownIssues: readonly string[];
  };
};

export const DEFAULT_GROWTH_DATASET = {
  id: "campusfest-workbook-v4",
  metadata: {
    eventName: "CampusFest 2025",
    sourceName: "CampusFest calculation workbook",
    version: "v4",
    displayName: "Workbook v4",
    sourceLabel: "calculation workbook v4",
    currency: "INR",
    reportingPeriod: {
      endDate: "2025-04-20",
      timezone: "Asia/Kolkata",
      description: "End of day snapshot",
    },
  },
  historicalFunnel: {
    identifiedExternalPeople: 3_625,
    registrations: 2_800,
    confirmedRegistrations: 2_500,
    registeredVerifiedAttendees: 1_925,
    walkInVerifiedAttendees: 125,
    totalVerifiedAttendance: 2_050,
  },
  historicalNetSpend: 274_000,
  channels: [
    { channel: "Paid Social", identifiedPeople: 960, spend: 93_000, attendees: 340 },
    { channel: "Creator Partners", identifiedPeople: 490, spend: 59_000, attendees: 175 },
    { channel: "Campus Ambassadors", identifiedPeople: 600, spend: 42_000, attendees: 390 },
    { channel: "College Partnerships", identifiedPeople: 500, spend: 31_000, attendees: 385 },
    { channel: "Student Referrals", identifiedPeople: 410, spend: 19_000, attendees: 275 },
    { channel: "Community Groups", identifiedPeople: 250, spend: 16_000, attendees: 165 },
    { channel: "Organic Search", identifiedPeople: 290, spend: 14_000, attendees: 195 },
  ],
  dataQuality: {
    attendeeLevelRowsIncluded: false,
    attributionMethod: "first-touch",
    knownIssues: [
      "Channel-level identified people total 3,500, which is 125 below the funnel total; the source does not explain the difference.",
      "Attendee-level source rows are not included in this repository.",
    ],
  },
} as const satisfies GrowthDataset;

export const ACTIVE_GROWTH_DATASET: GrowthDataset = DEFAULT_GROWTH_DATASET;

export function formatReportingDate(dataset: GrowthDataset) {
  return new Date(`${dataset.metadata.reportingPeriod.endDate}T00:00:00Z`).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
  );
}

export type HistoricalMetrics = HistoricalFunnelMetrics & {
  sourceAsOf: string;
  acquisitionYield: number;
  confirmedShowRate: number;
  historicalNetSpend: number;
};

export function getHistoricalMetrics(dataset: GrowthDataset): HistoricalMetrics {
  const funnel = dataset.historicalFunnel;
  return {
    ...funnel,
    sourceAsOf: dataset.metadata.reportingPeriod.endDate,
    acquisitionYield:
      funnel.identifiedExternalPeople === 0
        ? 0
        : funnel.registeredVerifiedAttendees / funnel.identifiedExternalPeople,
    confirmedShowRate:
      funnel.confirmedRegistrations === 0
        ? 0
        : funnel.registeredVerifiedAttendees / funnel.confirmedRegistrations,
    historicalNetSpend: dataset.historicalNetSpend,
  };
}

export function getChannelTotals(dataset: GrowthDataset) {
  return dataset.channels.reduce(
    (totals, channel) => ({
      identifiedPeople: totals.identifiedPeople + channel.identifiedPeople,
      spend: totals.spend + channel.spend,
      attendees: totals.attendees + channel.attendees,
    }),
    { identifiedPeople: 0, spend: 0, attendees: 0 },
  );
}

export function getFunnelConversionRates(dataset: GrowthDataset) {
  const funnel = dataset.historicalFunnel;
  return {
    identifiedToRegistration:
      funnel.identifiedExternalPeople === 0
        ? 0
        : funnel.registrations / funnel.identifiedExternalPeople,
    registrationToConfirmed:
      funnel.registrations === 0 ? 0 : funnel.confirmedRegistrations / funnel.registrations,
    confirmedToAttendance:
      funnel.confirmedRegistrations === 0
        ? 0
        : funnel.registeredVerifiedAttendees / funnel.confirmedRegistrations,
  };
}

export function getUnassignedChannelIdentifiedPeople(dataset: GrowthDataset) {
  return (
    dataset.historicalFunnel.identifiedExternalPeople - getChannelTotals(dataset).identifiedPeople
  );
}

export const historicalMetrics = getHistoricalMetrics(ACTIVE_GROWTH_DATASET);
export const channelPerformance = ACTIVE_GROWTH_DATASET.channels;
export const channelTotals = getChannelTotals(ACTIVE_GROWTH_DATASET);
export const funnelConversionRates = getFunnelConversionRates(ACTIVE_GROWTH_DATASET);
export const unassignedChannelIdentifiedPeople =
  getUnassignedChannelIdentifiedPeople(ACTIVE_GROWTH_DATASET);

const APPROVED_ACQUISITION_ALLOCATION_INR = 145_000;
const APPROVED_ATTENDANCE_RECOVERY_ALLOCATION_INR = 20_000;
const APPROVED_CONTINGENCY_RESERVE_INR = 25_000;
const APPROVED_CONDITIONAL_SCALE_UP_RESERVE_INR = 110_000;

export const APPROVED_BUDGET_PLAN = {
  acquisitionAllocationInr: APPROVED_ACQUISITION_ALLOCATION_INR,
  attendanceRecoveryAllocationInr: APPROVED_ATTENDANCE_RECOVERY_ALLOCATION_INR,
  initialExecutionBudgetInr:
    APPROVED_ACQUISITION_ALLOCATION_INR + APPROVED_ATTENDANCE_RECOVERY_ALLOCATION_INR,
  contingencyReserveInr: APPROVED_CONTINGENCY_RESERVE_INR,
  conditionalScaleUpReserveInr: APPROVED_CONDITIONAL_SCALE_UP_RESERVE_INR,
  conditionalScaleUpReserveIsUpfront: false,
  totalBudgetCeilingInr:
    APPROVED_ACQUISITION_ALLOCATION_INR +
    APPROVED_ATTENDANCE_RECOVERY_ALLOCATION_INR +
    APPROVED_CONTINGENCY_RESERVE_INR +
    APPROVED_CONDITIONAL_SCALE_UP_RESERVE_INR,
} as const;

export const DEFAULT_ASSUMPTIONS = {
  baseTarget: 2_400,
  stretchTarget: 2_500,
  yieldPercent: historicalMetrics.acquisitionYield * 100,
  baseRecovery: 40,
  stretchRecovery: 50,
  prospectCeiling: 4_500,
  marketingBudgetCeiling: APPROVED_BUDGET_PLAN.totalBudgetCeilingInr,
  initialExecutionBudget: APPROVED_BUDGET_PLAN.initialExecutionBudgetInr,
  contingencyBudget: APPROVED_BUDGET_PLAN.contingencyReserveInr,
  conditionalReserve: APPROVED_BUDGET_PLAN.conditionalScaleUpReserveInr,
} as const;

export const DEFAULT_CHANNEL_MIX = [
  { name: "College Partnerships", share: 35 },
  { name: "Peer Referrals", share: 30 },
  { name: "Campus Ambassadors", share: 20 },
  { name: "Community-led", share: 15 },
] as const;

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

export type ChannelMixAllocation = {
  name: string;
  share: number;
};

export type TaskStatus = "Todo" | "In progress" | "Done";
export type TaskPriority = "Low" | "Medium" | "High";
export type GrowthTask = {
  id: string;
  title: string;
  owner: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
};

export type ExperimentStatus = "Idea" | "Planned" | "Running" | "Complete" | "Paused";
export type GrowthExperiment = {
  id: string;
  name: string;
  hypothesis: string;
  metric: string;
  owner: string;
  status: ExperimentStatus;
  outcome: string;
};

export type ScenarioInputs = {
  target: number;
  recoveryTarget: number;
  yieldRate: number;
  prospectCeiling: number;
};

export function calculateScenario({
  dataset,
  target,
  recoveryTarget,
  yieldRate,
  prospectCeiling,
}: ScenarioInputs & { dataset: GrowthDataset }) {
  const historical = getHistoricalMetrics(dataset);
  const acquisitionAttendeesRequired = Math.max(
    0,
    target - historical.totalVerifiedAttendance - recoveryTarget,
  );
  const prospectsRequired =
    acquisitionAttendeesRequired === 0
      ? 0
      : yieldRate > 0
        ? Math.ceil(acquisitionAttendeesRequired / yieldRate)
        : null;
  const projectedIdentifiedPeople =
    prospectsRequired === null ? null : historical.identifiedExternalPeople + prospectsRequired;

  return {
    acquisitionAttendeesRequired,
    prospectsRequired,
    projectedIdentifiedPeople,
    prospectHeadroom:
      projectedIdentifiedPeople === null ? null : prospectCeiling - projectedIdentifiedPeople,
    projectedAttendance:
      historical.totalVerifiedAttendance + acquisitionAttendeesRequired + recoveryTarget,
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

export function calculateChannelMixPlan(
  acquisitionAttendees: number,
  mix: readonly ChannelMixAllocation[],
) {
  const totalShare = mix.reduce((total, channel) => total + Math.max(0, channel.share), 0);
  if (totalShare <= 0) {
    return mix.map((channel) => ({ ...channel, normalizedShare: 0, attendees: 0 }));
  }

  const allocations = mix.map((channel) => {
    const normalizedShare = (Math.max(0, channel.share) / totalShare) * 100;
    const exactAttendees = (Math.max(0, acquisitionAttendees) * normalizedShare) / 100;
    return {
      ...channel,
      normalizedShare,
      attendees: Math.floor(exactAttendees),
      remainder: exactAttendees % 1,
    };
  });
  let unallocated =
    Math.max(0, acquisitionAttendees) -
    allocations.reduce((total, allocation) => total + allocation.attendees, 0);

  for (const allocation of [...allocations].sort(
    (left, right) => right.remainder - left.remainder,
  )) {
    if (unallocated <= 0) break;
    allocation.attendees += 1;
    unallocated -= 1;
  }

  return allocations.map(({ remainder: _remainder, ...allocation }) => allocation);
}

export function getGrowthCopilotAnswer(
  dataset: GrowthDataset,
  question: string,
  assumptions: PlanningAssumptions,
  tasks: readonly GrowthTask[],
  experiments: readonly GrowthExperiment[],
) {
  const query = question.trim().toLowerCase();
  const historical = getHistoricalMetrics(dataset);
  const baseScenario = calculateScenario({
    dataset,
    target: assumptions.baseTarget,
    recoveryTarget: assumptions.baseRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const stretchScenario = calculateScenario({
    dataset,
    target: assumptions.stretchTarget,
    recoveryTarget: assumptions.stretchRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const bestChannel = [...dataset.channels].sort(
    (left, right) =>
      (calculateFirstTouchCac(left.spend, left.attendees) ?? Number.POSITIVE_INFINITY) -
      (calculateFirstTouchCac(right.spend, right.attendees) ?? Number.POSITIVE_INFINITY),
  )[0];

  if (query.includes("task")) {
    const openTasks = tasks.filter((task) => task.status !== "Done");
    return `You have ${openTasks.length} open task${openTasks.length === 1 ? "" : "s"} and ${tasks.length - openTasks.length} done. ${
      openTasks.length > 0
        ? `Next up: ${openTasks
            .slice(0, 3)
            .map((task) => `${task.title} (${task.status.toLowerCase()})`)
            .join("; ")}.`
        : "Add a task to turn a growth recommendation into an owned action."
    }`;
  }

  if (query.includes("experiment") || query.includes("test")) {
    const activeExperiments = experiments.filter(
      (experiment) => experiment.status === "Running" || experiment.status === "Planned",
    );
    const completedExperiments = experiments.filter(
      (experiment) => experiment.status === "Complete",
    );
    return `There are ${activeExperiments.length} planned or running experiments and ${completedExperiments.length} marked complete. ${
      completedExperiments.length > 0
        ? "Review the manually entered outcome notes before using any result; this assistant does not infer experiment impact."
        : "No experiment results are recorded yet, so there is no measured lift to report."
    }`;
  }

  if (query.includes("channel") || query.includes("cac") || query.includes("cost")) {
    const cac = bestChannel
      ? calculateFirstTouchCac(bestChannel.spend, bestChannel.attendees)
      : null;
    return bestChannel && cac !== null
      ? `${bestChannel.channel} has the lowest historical first-touch CAC in ${dataset.metadata.displayName} at ₹${cac.toFixed(2)} per registered attendee (${bestChannel.attendees} attributed attendees; ₹${bestChannel.spend.toLocaleString("en-IN")} net spend). First-touch attribution is not proof of incremental lift or a forecast of marginal cost.`
      : "Channel CAC is unavailable because the source has no channel with attributed attendees.";
  }

  if (query.includes("funnel") || query.includes("show") || query.includes("registration")) {
    return `${dataset.metadata.displayName} records ${historical.registrations.toLocaleString("en-IN")} external registrations, ${historical.confirmedRegistrations.toLocaleString("en-IN")} confirmed registrations, and ${historical.registeredVerifiedAttendees.toLocaleString("en-IN")} registered verified attendees (${(historical.confirmedShowRate * 100).toFixed(2)}% of confirmed). ${historical.walkInVerifiedAttendees} verified walk-ins are separate from registered acquisition.`;
  }

  if (query.includes("budget") || query.includes("spend")) {
    const plannedBudget = calculateBudgetTotal(assumptions);
    return `The current planning components total ₹${plannedBudget.toLocaleString("en-IN")} against a ₹${assumptions.marketingBudgetCeiling.toLocaleString("en-IN")} ceiling. Historical net channel spend was ₹${historical.historicalNetSpend.toLocaleString("en-IN")}; it is a separate source actual, not a budget recommendation.`;
  }

  if (
    query.includes("target") ||
    query.includes("forecast") ||
    query.includes("prospect") ||
    query.includes("yield")
  ) {
    return `At the editable ${assumptions.yieldPercent.toFixed(2)}% acquisition yield, the base target of ${assumptions.baseTarget.toLocaleString("en-IN")} requires ${baseScenario.acquisitionAttendeesRequired.toLocaleString("en-IN")} acquisition attendees and ${baseScenario.prospectsRequired?.toLocaleString("en-IN") ?? "an undefined"} prospects (plus the separate ${assumptions.baseRecovery} recovery assumption). Stretch requires ${stretchScenario.acquisitionAttendeesRequired.toLocaleString("en-IN")} acquisition attendees and ${stretchScenario.prospectsRequired?.toLocaleString("en-IN") ?? "an undefined"} prospects. These are planning calculations, not guaranteed outcomes.`;
  }

  return `${dataset.metadata.displayName} records ${historical.totalVerifiedAttendance.toLocaleString("en-IN")} unique verified attendees (${historical.registeredVerifiedAttendees.toLocaleString("en-IN")} registered and ${historical.walkInVerifiedAttendees} walk-ins). Your editable base plan targets ${assumptions.baseTarget.toLocaleString("en-IN")} attendees and currently requires ${baseScenario.prospectsRequired?.toLocaleString("en-IN") ?? "an undefined"} prospects at a ${assumptions.yieldPercent.toFixed(2)}% yield. Ask about the funnel, channels, budget, targets, tasks, or experiments for a focused breakdown.`;
}
