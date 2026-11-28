import { describe, expect, it } from "vitest";

import {
  buildCampaignGovernanceResult,
  evaluateCampaignGovernance,
  formatGrowthAnalysisMessage,
} from "@/lib/growth-ai";

const review = {
  achievementByReview: [40],
  actualCampaignCost: 100,
  approvedPlanCost: 100,
  trackingPercent: 95,
  statisticalEvidenceSufficient: true,
};

describe("campaign governance", () => {
  it("uses CHANGE for 40% in the first review", () => {
    expect(evaluateCampaignGovernance(review)).toBe("CHANGE");
  });

  it("uses STOP after two consecutive reviews below 50%", () => {
    expect(evaluateCampaignGovernance({ ...review, achievementByReview: [40, 40] })).toBe("STOP");
  });

  it("uses STOP when campaign cost exceeds 1.25x plan, regardless of review count", () => {
    expect(evaluateCampaignGovernance({ ...review, actualCampaignCost: 126 })).toBe("STOP");
  });

  it("uses CHANGE at 60% achievement", () => {
    expect(evaluateCampaignGovernance({ ...review, achievementByReview: [60] })).toBe("CHANGE");
  });

  it("uses SCALE at 85% when every scale gate is met", () => {
    expect(evaluateCampaignGovernance({ ...review, achievementByReview: [85] })).toBe("SCALE");
  });

  it("presents the independent cost STOP decision in the final user-facing response", () => {
    const result = buildCampaignGovernanceResult(
      undefined,
      "The campaign achieved 40% of target in its first review, but actual campaign cost is 1.3x the approved plan.",
    );

    expect(result?.decision).toBe("STOP");
    expect(
      formatGrowthAnalysisMessage("A financial audit is recommended.", result?.presentation),
    ).toBe(
      `${[
        "Decision: STOP",
        "Reason: Actual cost is 1.3× approved plan, exceeding the 1.25× STOP threshold.",
        "Clarification: The two-consecutive-review condition applies to the below-50% achievement trigger, not the independent cost trigger.",
        "Follow-up: Audit cost drivers and stop further campaign spend, subject to human approval.",
      ].join("\n")}\n\nA financial audit is recommended.`,
    );
  });
});
