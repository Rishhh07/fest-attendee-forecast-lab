import {
  APPROVED_BUDGET_PLAN,
  calculateBudgetTotal,
  calculateChannelMixPlan,
  calculateFirstTouchCac,
  calculateScenario,
  getChannelTotals,
  getFunnelConversionRates,
  getHistoricalMetrics,
  getUnassignedChannelIdentifiedPeople,
  type GrowthDataset,
  type GrowthExperiment,
  type GrowthTask,
  type HistoricalMetrics,
  type PlanningAssumptions,
} from "@/lib/campusfest-data";

export type ProposedAction = {
  type: "create_task";
  title: string;
  owner: string;
  priority: "Low" | "Medium" | "High";
  status: "Todo";
  dueDate: string;
};

export type CampaignGovernanceDecision = "SCALE" | "CHANGE" | "STOP";

export type CampaignGovernanceReview = {
  achievementByReview: number[];
  actualCampaignCost: number;
  approvedPlanCost: number;
  trackingPercent: number;
  statisticalEvidenceSufficient: boolean;
};

export type GrowthAnalysisResponse = {
  summary: string;
  recommendations: string[];
  proposedActions: ProposedAction[];
  engine: "gemini" | "openrouter" | "local";
  campaignDecision?: CampaignGovernanceDecision;
  campaignDecisionPresentation?: string;
  note?: string;
};

export type GrowthChatContext = {
  metadata: GrowthDataset["metadata"];
  dataQuality: GrowthDataset["dataQuality"];
  classifications: {
    historical: "Historical dataset actuals";
    campaigns: "Historical channel performance; current campaign status not supplied";
    targets: "Editable planning targets";
    assumptions: "Editable planning assumptions";
  };
  historical: HistoricalMetrics;
  funnel: ReturnType<typeof getFunnelConversionRates>;
  channelPerformance: GrowthDataset["channels"];
  channelTotals: ReturnType<typeof getChannelTotals>;
  unassignedChannelIdentifiedPeople: number;
  assumptions: PlanningAssumptions;
  budget: {
    plannedTotal: number;
    ceiling: number;
    utilization: number;
    historicalNetSpend: number;
  };
  targets: {
    base: ReturnType<typeof calculateScenario>;
    stretch: ReturnType<typeof calculateScenario>;
  };
  strategyPlan: {
    acquisitionAllocationBasis: "required incremental acquisition attendees";
    acquisitionChannelMix: {
      channel: string;
      acquisitionAttendeeSharePercent: number;
      acquisitionAttendees: number;
    }[];
  };
  prioritisation: {
    status: "not_provided";
    scores: null;
  };
  approvedBudgetPlan: typeof APPROVED_BUDGET_PLAN;
  tasks: GrowthTask[];
  experiments: GrowthExperiment[];
};

export type GrowthAIProvider = {
  name: GrowthAnalysisResponse["engine"];
  generate(
    prompt: string,
    context: GrowthChatContext,
    question: string,
  ): Promise<GrowthAnalysisResponse>;
};

export type ConfiguredGrowthProvider = "gemini" | "local" | "checking" | "unknown";
export type GrowthProviderRequestHealth = "untested" | "connected" | "unavailable";

export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

export function resolveGeminiModel(configuredModel: string) {
  return configuredModel || DEFAULT_GEMINI_MODEL;
}

export function formatProviderStatus(
  provider: ConfiguredGrowthProvider,
  requestHealth: GrowthProviderRequestHealth,
) {
  if (provider === "checking") return "Checking provider…";
  if (provider === "unknown") return "Provider status unavailable";
  if (provider === "local") return "Local analytics";
  if (requestHealth === "connected") return "Gemini · Connected";
  if (requestHealth === "unavailable") return "Gemini · Temporarily unavailable";
  return "Gemini · Ready to test";
}

export function evaluateCampaignGovernance({
  achievementByReview,
  actualCampaignCost,
  approvedPlanCost,
  trackingPercent,
  statisticalEvidenceSufficient,
}: CampaignGovernanceReview): CampaignGovernanceDecision {
  if (
    achievementByReview.length === 0 ||
    achievementByReview.some((value) => !Number.isFinite(value) || value < 0) ||
    !Number.isFinite(actualCampaignCost) ||
    actualCampaignCost < 0 ||
    !Number.isFinite(approvedPlanCost) ||
    approvedPlanCost <= 0 ||
    !Number.isFinite(trackingPercent) ||
    trackingPercent < 0 ||
    trackingPercent > 100
  ) {
    throw new Error("Campaign governance review data is invalid.");
  }

  const costRatio = actualCampaignCost / approvedPlanCost;
  const currentAchievement = achievementByReview.at(-1)!;
  const previousAchievement = achievementByReview.at(-2);

  if (
    isCampaignCostStop(costRatio) ||
    (currentAchievement < 50 && previousAchievement !== undefined && previousAchievement < 50)
  ) {
    return "STOP";
  }

  if (
    currentAchievement >= 80 &&
    costRatio <= 1 &&
    trackingPercent >= 95 &&
    statisticalEvidenceSufficient
  ) {
    return "SCALE";
  }

  return "CHANGE";
}

function isCampaignCostStop(costRatio: number) {
  return costRatio > 1.25;
}

function formatCostRatio(costRatio: number) {
  return `${costRatio.toFixed(2).replace(/\.?0+$/, "")}×`;
}

export function extractCampaignCostRatio(question: string) {
  const match = question.match(
    /\b(?:actual\s+(?:campaign\s+)?cost|campaign\s+(?:cost|spend))\b[^0-9]{0,24}(\d+(?:\.\d+)?)\s*(?:x|×|times)\s*(?:the\s+)?(?:approved\s+)?(?:campaign\s+)?(?:plan|budget)\b/i,
  );
  return match ? Number(match[1]) : undefined;
}

export function buildCampaignGovernanceResult(
  review: CampaignGovernanceReview | undefined,
  question: string,
) {
  const explicitCostRatio = extractCampaignCostRatio(question);
  if (explicitCostRatio !== undefined && isCampaignCostStop(explicitCostRatio)) {
    return {
      decision: "STOP" as const,
      presentation: formatCampaignGovernanceDecision("STOP", explicitCostRatio, false),
    };
  }
  if (!review) return undefined;

  const decision = evaluateCampaignGovernance(review);
  const costRatio = review.actualCampaignCost / review.approvedPlanCost;
  return {
    decision,
    presentation: formatCampaignGovernanceDecision(
      decision,
      costRatio,
      review.achievementByReview.length > 1 &&
        review.achievementByReview.at(-1)! < 50 &&
        review.achievementByReview.at(-2)! < 50,
    ),
  };
}

function formatCampaignGovernanceDecision(
  decision: CampaignGovernanceDecision,
  costRatio: number,
  consecutiveUnderperformance: boolean,
) {
  if (decision === "STOP" && isCampaignCostStop(costRatio)) {
    return [
      "Decision: STOP",
      `Reason: Actual cost is ${formatCostRatio(costRatio)} approved plan, exceeding the 1.25× STOP threshold.`,
      "Clarification: The two-consecutive-review condition applies to the below-50% achievement trigger, not the independent cost trigger.",
      "Follow-up: Audit cost drivers and stop further campaign spend, subject to human approval.",
    ].join("\n");
  }
  if (decision === "STOP" && consecutiveUnderperformance) {
    return [
      "Decision: STOP",
      "Reason: Achievement is below 50% of target for two consecutive reviews.",
      "Clarification: The two-consecutive-review condition applies to the below-50% achievement trigger; actual campaign cost above 1.25× plan is an independent STOP trigger.",
      "Follow-up: Stop further campaign spend and audit the campaign, subject to human approval.",
    ].join("\n");
  }
  if (decision === "CHANGE") {
    return [
      "Decision: CHANGE",
      "Reason: No STOP condition is met and at least one SCALE condition is not met.",
      "Follow-up: Audit and optimize campaign performance; continue monitoring.",
    ].join("\n");
  }
  return [
    "Decision: SCALE",
    "Reason: Achievement, cost, tracking, and statistical-evidence gates are all met.",
    "Follow-up: Scale cautiously and keep monitoring performance.",
  ].join("\n");
}

export function formatGrowthAnalysisMessage(
  summary: string | undefined,
  campaignDecisionPresentation?: string,
  recommendations: string[] = [],
) {
  const recommendationText = recommendations.length
    ? `Recommendations:\n${recommendations.map((item) => `• ${item}`).join("\n")}`
    : "";
  return [
    campaignDecisionPresentation,
    summary?.trim() || "No analysis was returned.",
    recommendationText,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function normalizeCurrencyLabels(text: string) {
  return text
    .replace(/\$\s*(?=\d)/g, "₹")
    .replace(/\b(?:USD|INR|Rs\.?)\s*(?=\d)/gi, "₹")
    .replace(/(\d[\d,]*(?:\.\d+)?)\s*(?:USD|INR|US dollars?|dollars?)(?!\w)/gi, "₹$1");
}

export function buildGrowthContext({
  assumptions,
  tasks,
  experiments,
  channelMix,
  dataset,
}: {
  assumptions: PlanningAssumptions;
  tasks: readonly GrowthTask[];
  experiments: readonly GrowthExperiment[];
  channelMix: readonly { name: string; share: number }[];
  dataset: GrowthDataset;
}): GrowthChatContext {
  const plannedTotal = calculateBudgetTotal(assumptions);
  const baseTarget = calculateScenario({
    dataset,
    target: assumptions.baseTarget,
    recoveryTarget: assumptions.baseRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const stretchTarget = calculateScenario({
    dataset,
    target: assumptions.stretchTarget,
    recoveryTarget: assumptions.stretchRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  return {
    metadata: dataset.metadata,
    dataQuality: dataset.dataQuality,
    classifications: {
      historical: "Historical dataset actuals",
      campaigns: "Historical channel performance; current campaign status not supplied",
      targets: "Editable planning targets",
      assumptions: "Editable planning assumptions",
    },
    historical: getHistoricalMetrics(dataset),
    funnel: getFunnelConversionRates(dataset),
    channelPerformance: dataset.channels,
    channelTotals: getChannelTotals(dataset),
    unassignedChannelIdentifiedPeople: getUnassignedChannelIdentifiedPeople(dataset),
    assumptions,
    budget: {
      plannedTotal,
      ceiling: assumptions.marketingBudgetCeiling,
      utilization:
        assumptions.marketingBudgetCeiling > 0
          ? plannedTotal / assumptions.marketingBudgetCeiling
          : 0,
      historicalNetSpend: dataset.historicalNetSpend,
    },
    targets: {
      base: baseTarget,
      stretch: stretchTarget,
    },
    strategyPlan: {
      acquisitionAllocationBasis: "required incremental acquisition attendees",
      acquisitionChannelMix: calculateChannelMixPlan(
        baseTarget.acquisitionAttendeesRequired,
        channelMix,
      ).map((allocation) => ({
        channel: allocation.name,
        acquisitionAttendeeSharePercent: allocation.normalizedShare,
        acquisitionAttendees: allocation.attendees,
      })),
    },
    prioritisation: {
      status: "not_provided",
      scores: null,
    },
    approvedBudgetPlan: { ...APPROVED_BUDGET_PLAN },
    tasks: tasks.map((task) => ({ ...task })),
    experiments: experiments.map((experiment) => ({ ...experiment })),
  };
}

export function validateProposedAction(value: unknown): ProposedAction {
  if (!value || typeof value !== "object") throw new Error("Action is missing.");
  const action = value as Record<string, unknown>;
  if (action["type"] !== "create_task") throw new Error("Unsupported proposed action.");
  if (
    typeof action["title"] !== "string" ||
    action["title"].trim().length < 3 ||
    action["title"].length > 120
  ) {
    throw new Error("Task title must contain 3 to 120 characters.");
  }
  if (typeof action["owner"] !== "string" || action["owner"].length > 80) {
    throw new Error("Task owner is invalid.");
  }
  if (!["Low", "Medium", "High"].includes(String(action["priority"]))) {
    throw new Error("Task priority is invalid.");
  }
  if (action["status"] !== "Todo") throw new Error("New tasks must start in Todo status.");
  if (typeof action["dueDate"] !== "string") throw new Error("Task due date is invalid.");
  if (action["dueDate"] && !/^\d{4}-\d{2}-\d{2}$/.test(action["dueDate"])) {
    throw new Error("Task due date must use YYYY-MM-DD.");
  }
  return {
    type: "create_task",
    title: action["title"].trim(),
    owner: action["owner"].trim(),
    priority: action["priority"] as ProposedAction["priority"],
    status: "Todo",
    dueDate: action["dueDate"],
  };
}

export function executeApprovedAction(action: unknown): GrowthTask {
  const validated = validateProposedAction(action);
  return {
    id: crypto.randomUUID(),
    title: validated.title,
    owner: validated.owner,
    priority: validated.priority,
    status: "Todo",
    dueDate: validated.dueDate,
  };
}

export function generateLocalAnalysis(
  question: string,
  context: GrowthChatContext,
): GrowthAnalysisResponse {
  const query = question.toLowerCase();
  const best = [...context.channelPerformance].sort(
    (left, right) =>
      (calculateFirstTouchCac(left.spend, left.attendees) ?? Infinity) -
      (calculateFirstTouchCac(right.spend, right.attendees) ?? Infinity),
  )[0];
  const openTasks = context.tasks.filter((task) => task.status !== "Done");
  let summary: string;
  if (query.includes("campaign") || query.includes("governance") || query.includes("stop")) {
    summary =
      "Current campaign review metrics were not supplied, so a campaign decision cannot be determined from historical channel performance. Apply SCALE only at 80%+ of target, cost at or below 1.0x approved plan, tracking at least 95%, and sufficient statistical evidence. Use CHANGE/monitor for one review below 50%; STOP only after two consecutive reviews below 50% or when current campaign cost exceeds 1.25x its approved plan. Historical total spend is not current campaign cost or an approved campaign budget.";
  } else if (query.includes("funnel") || query.includes("show")) {
    summary = `Historical funnel: ${context.historical.registrations.toLocaleString("en-IN")} registrations became ${context.historical.confirmedRegistrations.toLocaleString("en-IN")} confirmed, then ${context.historical.registeredVerifiedAttendees.toLocaleString("en-IN")} registered verified attendees (${(context.historical.confirmedShowRate * 100).toFixed(1)}% confirmed-show rate).`;
  } else if (query.includes("channel") || query.includes("cac")) {
    const cac = best ? calculateFirstTouchCac(best.spend, best.attendees) : null;
    summary =
      best && cac !== null
        ? `${best.channel} has the lowest historical first-touch CAC at ₹${cac.toFixed(2)} (${best.attendees} attendees, ₹${best.spend.toLocaleString("en-IN")} spend). This is attribution, not proven incremental lift.`
        : "Channel CAC cannot be calculated from the supplied historical data.";
  } else if (query.includes("budget") || query.includes("spend")) {
    summary = `Planning components total ₹${context.budget.plannedTotal.toLocaleString("en-IN")} (${(context.budget.utilization * 100).toFixed(1)}% of the ₹${context.budget.ceiling.toLocaleString("en-IN")} ceiling). Historical channel spend was ₹${context.budget.historicalNetSpend.toLocaleString("en-IN")}, not a planning commitment.`;
  } else if (query.includes("task")) {
    summary = `There are ${openTasks.length} open tasks and ${context.tasks.length - openTasks.length} completed tasks.`;
  } else {
    summary = `Base target: ${context.assumptions.baseTarget.toLocaleString("en-IN")} attendees. At ${context.assumptions.yieldPercent.toFixed(1)}% yield, the supplied model requires ${context.targets.base.prospectsRequired?.toLocaleString("en-IN") ?? "an undefined"} prospects and an acquisition gap of ${context.targets.base.acquisitionAttendeesRequired.toLocaleString("en-IN")} attendees.`;
  }
  return {
    engine: "local",
    summary,
    recommendations: [
      "Use the historical channel mix only as evidence, not causal proof.",
      "Confirm budget and target assumptions before converting an analysis into owned work.",
    ],
    proposedActions: [],
    note: "Local analytics engine responding; no live AI model was called.",
  };
}
