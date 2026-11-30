
import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  buildCampaignGovernanceResult,
  buildGrowthContext,
  executeApprovedAction,
  generateLocalAnalysis,
  normalizeCurrencyLabels,
  resolveGeminiModel,
  validateProposedAction,
  type CampaignGovernanceReview,
  type GrowthAnalysisResponse,
  type GrowthChatContext,
  type GrowthAIProvider,
  type ProposedAction,
} from "./lib/growth-ai";
import {
  ACTIVE_GROWTH_DATASET,
  type GrowthExperiment,
  type GrowthTask,
  type PlanningAssumptions,
} from "./lib/campusfest-data";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function getServerSecret(env: unknown, name: string) {
  if (env && typeof env === "object" && name in env) {
    const value = (env as Record<string, unknown>)[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  if (typeof process !== "undefined") {
    const value = process.env[name];
    if (value?.trim()) return value.trim();
  }

  return "";
}

function providerPrompt(question: string, context: GrowthChatContext) {
  return `You are the CampusFest growth analyst. Use only the supplied JSON context and the user's question.

Currency: All budgets, spend, and costs are in Indian rupees (INR). Always format amounts with ₹ and Indian digit grouping; never use $, USD, or another currency.

Budget and strategy grounding (apply exactly):
- Use approvedBudgetPlan for approved budget allocations. Keep acquisitionAllocationInr, attendanceRecoveryAllocationInr, initialExecutionBudgetInr, contingencyReserveInr, conditionalScaleUpReserveInr, and totalBudgetCeilingInr distinct; do not invent, recompute, or redistribute allocations.
- conditionalScaleUpReserveIsUpfront is false. Treat that reserve as conditional, not as upfront or part of initial execution.
- assumptions.baseRecovery and assumptions.stretchRecovery are attendee counts; approvedBudgetPlan.attendanceRecoveryAllocationInr is currency. Do not conflate them.
- strategyPlan.acquisitionChannelMix percentages and attendee counts are for incremental acquisition only, never budget allocation. No per-channel budget percentages are supplied.
- prioritisation.scores is null because no canonical prioritisation scores are available. Do not invent scores or infer them from historical CAC.
- Editable assumptions and budget fields are scenario inputs; they do not override or redefine approvedBudgetPlan.

Campaign governance (apply exactly):
- SCALE only when achievement is at least 80%, actual campaign cost is at most 1.0x its approved campaign plan, tracking is at least 95%, and statistical evidence is sufficient.
- CHANGE when achievement is 50–79%, or cost is above 1.0x and at most 1.25x plan, or tracking is below 95%, or statistical evidence is insufficient. A single review below 50% is CHANGE/monitor, never STOP; an audit or optimization task is allowed.
- STOP only when achievement is below 50% for two consecutive reviews, or actual campaign cost is above 1.25x approved plan. The cost STOP gate is independent.
- Do not infer current campaign spend, approved campaign budget, target achievement, tracking, or review history from historical workbook totals. If those current review facts are not supplied, say the decision cannot be determined. Do not recommend budget reallocation without evaluating these gates.
- Return campaignReview as null unless the user's message supplies current review metrics. If supplied, include achievementByReview in chronological order, actualCampaignCost, approvedPlanCost, trackingPercent, and statisticalEvidenceSufficient. Never invent missing review evidence.

Classifications:
- historical = historical/source facts
- campaigns = historical campaign facts; current status is not supplied
- targets = planning targets, not actuals
- assumptions = planning assumptions, not facts

Return strict JSON only with this shape:
{"summary":"string","recommendations":["string"],"campaignReview":null,"proposedActions":[{"type":"create_task","title":"string","owner":"string","priority":"Low|Medium|High","status":"Todo","dueDate":"YYYY-MM-DD"}]}

Calculate performance from supplied data. Distinguish historical facts, targets, assumptions and simulated data. Do not claim causality. Proposed actions are suggestions only; the server will validate them. If no action is warranted, use [].

Question: ${question}
Context: ${JSON.stringify(context)}`;
}

function isCampaignGovernanceReview(value: unknown): value is CampaignGovernanceReview {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const review = value as Record<string, unknown>;

  return (
    Array.isArray(review["achievementByReview"]) &&
    review["achievementByReview"].every(
      (item) => typeof item === "number" && Number.isFinite(item),
    ) &&
    typeof review["actualCampaignCost"] === "number" &&
    typeof review["approvedPlanCost"] === "number" &&
    typeof review["trackingPercent"] === "number" &&
    typeof review["statisticalEvidenceSufficient"] === "boolean"
  );
}

function reviewIsGroundedInQuestion(
  review: CampaignGovernanceReview,
  question: string,
) {
  if (
    review.achievementByReview.length > 1 &&
    !/\b(?:two|2|both|consecutive|back[- ]to[- ]back|in a row|second review|review\s*(?:#|number)?\s*2)\b/i.test(
      question,
    )
  ) {
    return false;
  }

  const percentages = [
    ...question.matchAll(/(\d+(?:\.\d+)?)\s*(?:%|percent)/gi),
  ].map((match) => Number(match[1]));

  if (
    !review.achievementByReview.every((achievement) =>
      percentages.includes(achievement),
    ) ||
    !percentages.includes(review.trackingPercent)
  ) {
    return false;
  }

  const amounts = question
    .replace(/\d[\d,]*(?:\.\d+)?\s*(?:%|percent)/gi, "")
    .match(/\d[\d,]*(?:\.\d+)?/g)
    ?.map((value) => Number(value.replaceAll(",", "")));

  if (
    !amounts?.includes(review.actualCampaignCost) ||
    !amounts.includes(review.approvedPlanCost)
  ) {
    return false;
  }

  const evidenceIsNegative =
    /\b(?:insufficient|inadequate|not enough|no|underpowered|not significant)\b/i.test(
      question,
    );

  const evidenceIsPositive =
    /\b(?:sufficient|adequate|enough|significant|powered)\b/i.test(question);

  return review.statisticalEvidenceSufficient
    ? evidenceIsPositive && !evidenceIsNegative
    : evidenceIsNegative;
}

function isCampaignStopAction(action: ProposedAction) {
  return /\b(?:stop|pause|halt|cancel|shut(?:\s*down)?|discontinue|terminate|suspend)\b/i.test(
    action.title,
  );
}

function recommendsBudgetReallocation(recommendation: string) {
  const mentionsFunding =
    /\b(?:budget|fund(?:s|ing)?|spend|allocation)\b/i.test(recommendation);

  const mentionsMovement =
    /\b(?:reallocat\w*|redistribut\w*|shift\w*|transfer\w*|move)\b/i.test(
      recommendation,
    );

  return (
    mentionsFunding &&
    mentionsMovement &&
    !/\b(?:do not|don't|never|avoid|shouldn't|not recommend|not suggest)\b.{0,50}\b(?:reallocat\w*|redistribut\w*|shift\w*|transfer\w*|move)\b/i.test(
      recommendation,
    )
  );
}

function parseProviderJson(
  text: string,
  question: string,
): GrowthAnalysisResponse {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();

  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  if (typeof parsed["summary"] !== "string") {
    throw new Error("Malformed provider summary.");
  }

  const review =
    isCampaignGovernanceReview(parsed["campaignReview"]) &&
    reviewIsGroundedInQuestion(parsed["campaignReview"], question)
      ? parsed["campaignReview"]
      : undefined;

  let campaignGovernanceResult: ReturnType<
    typeof buildCampaignGovernanceResult
  >;

  try {
    campaignGovernanceResult = buildCampaignGovernanceResult(
      review,
      question,
    );
  } catch {
    campaignGovernanceResult = undefined;
  }

  const campaignDecision = campaignGovernanceResult?.decision;

  const recommendations = Array.isArray(parsed["recommendations"])
    ? parsed["recommendations"]
        .filter((item): item is string => typeof item === "string")
        .filter((item) => {
          if (
            recommendsBudgetReallocation(item) &&
            campaignDecision !== "SCALE"
          ) {
            return false;
          }

          if (
            /\b(?:stop|pause|halt|cancel|shut(?:\s*down)?|discontinue|terminate|suspend)\b/i.test(
              item,
            ) &&
            campaignDecision !== "STOP" &&
            !/\b(?:do not|don't|never|avoid|shouldn't)\b.{0,30}\b(?:stop|pause|halt|cancel|shut(?:\s*down)?|discontinue|terminate|suspend)\b/i.test(
              item,
            )
          ) {
            return false;
          }

          return true;
        })
        .slice(0, 5)
    : [];

  const proposedActions: ProposedAction[] = [];

  if (Array.isArray(parsed["proposedActions"])) {
    for (const candidate of parsed["proposedActions"].slice(0, 3)) {
      try {
        const action = validateProposedAction(candidate);

        if (
          isCampaignStopAction(action) &&
          campaignDecision !== "STOP"
        ) {
          continue;
        }

        if (
          recommendsBudgetReallocation(action.title) &&
          campaignDecision !== "SCALE"
        ) {
          continue;
        }

        proposedActions.push(action);
      } catch {
        // Invalid model suggestions are discarded rather than executed.
      }
    }
  }

  const normalizedSummary = normalizeCurrencyLabels(parsed["summary"]);

  const safeSummary =
    campaignDecision === "SCALE"
      ? normalizedSummary
      : normalizedSummary
          .split(/(?<=[.!?])\s+/)
          .filter(
            (sentence) =>
              !recommendsBudgetReallocation(sentence) &&
              (campaignDecision === "STOP" ||
                !/\b(?:stop|pause|halt|cancel|shut(?:\s*down)?|discontinue|terminate|suspend)\b/i.test(
                  sentence,
                ) ||
                /\b(?:do not|don't|never|avoid|shouldn't)\b.{0,30}\b(?:stop|pause|halt|cancel|shut(?:\s*down)?|discontinue|terminate|suspend)\b/i.test(
                  sentence,
                )),
          )
          .join(" ");

  return {
    summary:
      safeSummary ||
      "Budget reallocation recommendations were withheld because the required performance gates were not established.",
    recommendations: recommendations.map(normalizeCurrencyLabels),
    proposedActions: proposedActions.map((action) => ({
      ...action,
      title: normalizeCurrencyLabels(action.title),
      owner: normalizeCurrencyLabels(action.owner),
    })),
    engine: "gemini",
    ...(campaignGovernanceResult
      ? {
          campaignDecision: campaignGovernanceResult.decision,
          campaignDecisionPresentation:
            campaignGovernanceResult.presentation,
        }
      : {}),
  };
}

const GEMINI_PROVIDER_TIMEOUT_MS = 45_000;
const GEMINI_RETRY_JITTER_MAX_MS = 250;

type GeminiProviderPhase =
  | "fetch"
  | "response_headers"
  | "response_body"
  | "processing";

type GeminiGoogleErrorMetadata = {
  googleErrorStatus?: string;
  googleErrorCode?: number;
  googleErrorMessage?: string;
};

type GeminiDiagnosticMetadata = GeminiGoogleErrorMetadata & {
  attempt?: number;
};

function logGeminiDiagnostic(
  level: "info" | "warn" | "error",
  event: string,
  requestId: string,
  startedAt: number,
  phase: GeminiProviderPhase,
  status?: number,
  errorType?:
    | "aborted"
    | "http_error"
    | "response_parse_error"
    | "provider_error",
  metadata?: GeminiDiagnosticMetadata,
) {
  const details = {
    requestId,
    elapsedMs: Date.now() - startedAt,
    phase,
    ...(status === undefined ? {} : { status }),
    ...(errorType === undefined ? {} : { errorType }),
    ...metadata,
  };

  const log =
    level === "info"
      ? console.info
      : level === "warn"
        ? console.warn
        : console.error;

  log(`[Gemini] ${event}`, details);
}

function getGeminiRetryDelayMs(attempt: number) {
  const baseDelayMs = attempt === 0 ? 1_000 : 2_000;
  const jitterMs = Math.floor(Math.random() * (GEMINI_RETRY_JITTER_MAX_MS + 1));

  return baseDelayMs + jitterMs;
}

function isAbortError(error: unknown) {
  return (
    error !== null &&
    typeof error === "object" &&
    "name" in error &&
    error.name === "AbortError"
  );
}

function sanitizeGeminiErrorMessage(
  message: string,
  key: string,
  prompt: string,
  question: string,
) {
  let sanitized = message
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const sensitiveValue of [prompt, question, key]) {
    if (sensitiveValue) {
      sanitized = sanitized.split(sensitiveValue).join("[redacted]");
    }
  }

  sanitized = sanitized.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[redacted]");
  return sanitized.slice(0, 160) || undefined;
}

function parseGeminiGoogleErrorMetadata(
  body: string,
  key: string,
  prompt: string,
  question: string,
): GeminiGoogleErrorMetadata | undefined {
  let payload: unknown;

  try {
    payload = JSON.parse(body);
  } catch {
    return undefined;
  }

  if (!payload || typeof payload !== "object" || !("error" in payload)) {
    return undefined;
  }

  const error = payload.error;
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const googleErrorStatus =
    "status" in error &&
    typeof error.status === "string" &&
    /^[A-Z][A-Z0-9_]{0,39}$/.test(error.status)
      ? error.status
      : undefined;
  const googleErrorCode =
    "code" in error && typeof error.code === "number" && Number.isFinite(error.code)
      ? error.code
      : undefined;
  const googleErrorMessage =
    "message" in error && typeof error.message === "string"
      ? sanitizeGeminiErrorMessage(error.message, key, prompt, question)
      : undefined;

  if (
    googleErrorStatus === undefined &&
    googleErrorCode === undefined &&
    googleErrorMessage === undefined
  ) {
    return undefined;
  }

  return {
    ...(googleErrorStatus === undefined ? {} : { googleErrorStatus }),
    ...(googleErrorCode === undefined ? {} : { googleErrorCode }),
    ...(googleErrorMessage === undefined ? {} : { googleErrorMessage }),
  };
}

async function readGeminiGoogleErrorMetadata(
  response: Response,
  key: string,
  prompt: string,
  question: string,
  signal: AbortSignal,
): Promise<GeminiGoogleErrorMetadata | undefined> {
  let body: string;

  try {
    body = await response.text();
  } catch (error) {
    if (signal.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    if (isAbortError(error)) {
      throw error;
    }

    try {
      await response.body?.cancel();
    } catch {
      throw new Error("The AI provider request failed. Please retry.");
    }

    return undefined;
  }

  return parseGeminiGoogleErrorMetadata(body, key, prompt, question);
}

function waitForGeminiRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const timeout = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);

    const onAbort = () => {
      clearTimeout(timeout);
      signal.removeEventListener("abort", onAbort);
      reject(new DOMException("Aborted", "AbortError"));
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

class GeminiProvider implements GrowthAIProvider {
  name = "gemini" as const;

  constructor(
    private key: string,
    private model: string,
  ) {}

  async generate(
    prompt: string,
    _context: GrowthChatContext,
    question: string,
  ): Promise<GrowthAnalysisResponse> {
    const requestId = crypto.randomUUID();
    const startedAt = Date.now();
    const controller = new AbortController();

    let phase: GeminiProviderPhase = "fetch";
    let status: number | undefined;
    let timedOut = false;
    let attemptNumber = 0;
    let googleErrorMetadata: GeminiGoogleErrorMetadata | undefined;

    logGeminiDiagnostic(
      "info",
      "request started",
      requestId,
      startedAt,
      phase,
    );

    const timeout = setTimeout(() => {
      timedOut = true;

      logGeminiDiagnostic(
        "warn",
        "request timed out",
        requestId,
        startedAt,
        phase,
        status,
        undefined,
        { attempt: attemptNumber },
      );

      controller.abort();
    }, GEMINI_PROVIDER_TIMEOUT_MS);

    try {
      let response: Response | null = null;

      const retryableStatuses = new Set([408, 429, 500, 502, 503, 504]);

      for (let attempt = 0; attempt < 3; attempt++) {
        if (controller.signal.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }

        attemptNumber = attempt + 1;
        googleErrorMetadata = undefined;
        phase = "fetch";
        status = undefined;

        try {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                "x-goog-api-key": this.key,
              },
              signal: controller.signal,
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [{ text: prompt }],
                  },
                ],
                generationConfig: {
                  temperature: 0.2,
                  responseMimeType: "application/json",
                },
              }),
            },
          );
        } catch (error) {
          if (controller.signal.aborted) {
            throw new DOMException("Aborted", "AbortError");
          }

          if (isAbortError(error)) {
            throw error;
          }

          if (!(error instanceof TypeError) || attempt === 2) {
            throw new Error("The AI provider request failed. Please retry.");
          }

          logGeminiDiagnostic(
            "warn",
            "transient provider failure; retrying",
            requestId,
            startedAt,
            phase,
            undefined,
            "provider_error",
            { attempt: attemptNumber },
          );
          await waitForGeminiRetry(getGeminiRetryDelayMs(attempt), controller.signal);
          continue;
        }

        status = response.status;
        phase = "response_headers";

        logGeminiDiagnostic(
          "info",
          "response headers received",
          requestId,
          startedAt,
          phase,
          status,
          undefined,
          { attempt: attemptNumber },
        );

        if (!response.ok) {
          googleErrorMetadata = await readGeminiGoogleErrorMetadata(
            response,
            this.key,
            prompt,
            question,
            controller.signal,
          );
        }

        if (
          response.ok ||
          !retryableStatuses.has(response.status) ||
          attempt === 2
        ) {
          break;
        }

        logGeminiDiagnostic(
          "warn",
          "transient provider response; retrying",
          requestId,
          startedAt,
          phase,
          status,
          "http_error",
          { attempt: attemptNumber, ...googleErrorMetadata },
        );

        await waitForGeminiRetry(getGeminiRetryDelayMs(attempt), controller.signal);
      }

      if (!response) {
        throw new Error("Gemini did not return a response.");
      }

      phase = "response_headers";

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error(
            "The AI provider is rate limited. Please retry shortly.",
          );
        }

        throw new Error(
          `AI provider returned HTTP ${response.status}.`,
        );
      }

      phase = "response_body";

      const payload = (await response.json()) as {
        candidates?: {
          content?: {
            parts?: {
              text?: string;
            }[];
          };
        }[];
      };

      logGeminiDiagnostic(
        "info",
        "response body read",
        requestId,
        startedAt,
        phase,
        status,
        undefined,
        { attempt: attemptNumber },
      );

      const text =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("") ?? "";

      if (!text) {
        throw new Error(
          "The AI provider returned an empty response.",
        );
      }

      phase = "processing";

      return parseProviderJson(text, question);
    } catch (error) {
      if (isAbortError(error)) {
        if (!timedOut) {
          logGeminiDiagnostic(
            "warn",
            "request aborted",
            requestId,
            startedAt,
            phase,
            status,
            "aborted",
            { attempt: attemptNumber },
          );
        }

        throw new Error(
          "The AI provider timed out. Please retry.",
        );
      }

      logGeminiDiagnostic(
        "error",
        "provider error",
        requestId,
        startedAt,
        phase,
        status,
        error instanceof SyntaxError
          ? "response_parse_error"
          : status !== undefined &&
              (status < 200 || status >= 300)
            ? "http_error"
            : "provider_error",
        { attempt: attemptNumber, ...googleErrorMetadata },
      );

      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

function getProvider(env: unknown): GrowthAIProvider | null {
  const key = getServerSecret(env, "GEMINI_API_KEY");

  return key
    ? new GeminiProvider(
        key,
        resolveGeminiModel(getServerSecret(env, "GEMINI_MODEL")),
      )
    : null;
}

function getConfiguredProvider(env: unknown): "gemini" | "local" {
  return getServerSecret(env, "GEMINI_API_KEY")
    ? "gemini"
    : "local";
}

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }

  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(
  response: Response,
): Promise<Response> {
  if (response.status < 500) return response;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(
    consumeLastCapturedError() ??
      new Error(`h3 swallowed SSR error: ${body}`),
  );

  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as {
      unhandled?: unknown;
      message?: unknown;
    };

    return (
      payload.unhandled === true &&
      payload.message === "HTTPError"
    );
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);

      if (url.pathname === "/api/growth-chat/status") {
        if (request.method !== "GET") {
          return jsonResponse(
            { error: "Method not allowed." },
            405,
          );
        }

        return jsonResponse({
          provider: getConfiguredProvider(env),
        });
      }

      if (
        url.pathname === "/api/growth-chat" &&
        request.method === "POST"
      ) {
        let body: unknown;

        try {
          body = await request.json();
        } catch {
          return jsonResponse(
            { error: "Request body must be valid JSON." },
            400,
          );
        }

        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body)
        ) {
          return jsonResponse(
            { error: "Request body is invalid." },
            400,
          );
        }

        const payload = body as Record<string, unknown>;

        const message =
          typeof payload["message"] === "string"
            ? payload["message"].trim()
            : "";

        if (!message) {
          return jsonResponse(
            { error: "A message is required." },
            400,
          );
        }

        const assumptions = payload[
          "assumptions"
        ] as PlanningAssumptions | undefined;

        const tasks = payload["tasks"] as
          | GrowthTask[]
          | undefined;

        const experiments = payload["experiments"] as
          | GrowthExperiment[]
          | undefined;

        const channelMix = payload["channelMix"] as
          | { name: string; share: number }[]
          | undefined;

        if (
          !assumptions ||
          !Array.isArray(tasks) ||
          !Array.isArray(experiments) ||
          !Array.isArray(channelMix)
        ) {
          return jsonResponse(
            { error: "Current application context is incomplete." },
            400,
          );
        }

        if (payload["approvedAction"] !== undefined) {
          try {
            const confirmed = executeApprovedAction(
              payload["approvedAction"],
            );

            return jsonResponse({
              ok: true,
              confirmedAction:
                "Task creation was validated and approved.",
              task: confirmed,
            });
          } catch (error) {
            return jsonResponse(
              {
                error:
                  error instanceof Error
                    ? error.message
                    : "The proposed action is invalid.",
              },
              400,
            );
          }
        }

        const context = buildGrowthContext({
          dataset: ACTIVE_GROWTH_DATASET,
          assumptions,
          tasks,
          experiments,
          channelMix,
        });

        const provider = getProvider(env);

        if (!provider) {
          return jsonResponse({
            ...generateLocalAnalysis(message, context),
            providerStatus: "fallback-active",
          });
        }

        try {
          const result = await provider.generate(
            providerPrompt(message, context),
            context,
            message,
          );

          return jsonResponse({
            ...result,
            providerStatus: "gemini-connected",
          });
        } catch (error) {
          return jsonResponse(
            {
              providerStatus: "provider-error",
              error:
                error instanceof Error
                  ? error.message
                  : "Gemini request failed.",
            },
            502,
          );
        }
      }

      if (
        url.pathname === "/api/growth-chat" &&
        request.method !== "POST"
      ) {
        return jsonResponse(
          { error: "Method not allowed." },
          405,
        );
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);

      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);

      return new Response(renderErrorPage(), {
        status: 500,
        headers: {
          "content-type": "text/html; charset=utf-8",
        },
      });
    }
  },
};
