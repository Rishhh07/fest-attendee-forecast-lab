import {
  APPROVED_BUDGET_PLAN,
  DEFAULT_ASSUMPTIONS,
  DEFAULT_CHANNEL_MIX,
} from "@/lib/campusfest-data";
import type { GrowthChatContext } from "@/lib/growth-ai";
import server from "@/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiKey = "test-gemini-key";
const question = "Private attendee details must not appear in logs.";

function growthChatRequest() {
  return new Request("http://localhost/api/growth-chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message: question,
      assumptions: DEFAULT_ASSUMPTIONS,
      tasks: [],
      experiments: [],
      channelMix: DEFAULT_CHANNEL_MIX,
    }),
  });
}

function diagnosticLogText() {
  return JSON.stringify([
    vi.mocked(console.info).mock.calls,
    vi.mocked(console.warn).mock.calls,
    vi.mocked(console.error).mock.calls,
  ]);
}

function successfulGeminiResponse() {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  summary: "Grounded test response.",
                  recommendations: [],
                  proposedActions: [],
                }),
              },
            ],
          },
        },
      ],
    }),
    { status: 200 },
  );
}

describe("Gemini provider diagnostics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("aborts a fetch after 45 seconds and logs its phase without sensitive data", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(45_000);
    const response = await pendingResponse;
    const payload = (await response.json()) as { error: string };

    expect(payload.error).toBe("The AI provider timed out. Please retry.");
    expect(console.info).toHaveBeenCalledWith(
      "[Gemini] request started",
      expect.objectContaining({ elapsedMs: 0, phase: "fetch" }),
    );
    expect(console.warn).toHaveBeenCalledWith(
      "[Gemini] request timed out",
      expect.objectContaining({ elapsedMs: 45_000, phase: "fetch" }),
    );
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
  });

  it("aborts a response-body read after 45 seconds and logs the upstream status", async () => {
    let responseJsonCalled = false;
    const fetchMock = vi.fn<typeof fetch>(async (_input, init) => {
      const response = new Response(null, { status: 200 });
      vi.spyOn(response, "json").mockImplementation(
        () =>
          new Promise<never>((_resolve, reject) => {
            responseJsonCalled = true;
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("Aborted", "AbortError")),
              { once: true },
            );
          }),
      );
      return response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(responseJsonCalled).toBe(true);

    await vi.advanceTimersByTimeAsync(45_000);
    const response = await pendingResponse;
    const payload = (await response.json()) as { error: string };

    expect(payload.error).toBe("The AI provider timed out. Please retry.");
    expect(console.info).toHaveBeenCalledWith(
      "[Gemini] response headers received",
      expect.objectContaining({ phase: "response_headers", status: 200 }),
    );
    expect(console.warn).toHaveBeenCalledWith(
      "[Gemini] request timed out",
      expect.objectContaining({ elapsedMs: 45_000, phase: "response_body", status: 200 }),
    );
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
  });

  it("logs successful response headers and body-read timing without response content", async () => {
    const responseBody = {
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  summary: "Private model response content.",
                  recommendations: [],
                  proposedActions: [],
                }),
              },
            ],
          },
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response(JSON.stringify(responseBody), { status: 200 })),
    );

    const response = await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});

    expect(response.status).toBe(200);
    expect(console.info).toHaveBeenCalledWith(
      "[Gemini] response headers received",
      expect.objectContaining({ phase: "response_headers", status: 200 }),
    );
    expect(console.info).toHaveBeenCalledWith(
      "[Gemini] response body read",
      expect.objectContaining({ phase: "response_body", status: 200 }),
    );
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
    expect(diagnosticLogText()).not.toContain("Private model response content.");
  });

  it("retries a 503 once after one second and preserves successful parsing", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("Private upstream error body.", { status: 503 }))
      .mockResolvedValueOnce(successfulGeminiResponse());
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(1);
    const response = await pendingResponse;
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await response.json()).toMatchObject({
      providerStatus: "gemini-connected",
      summary: "Grounded test response.",
    });
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
    expect(diagnosticLogText()).not.toContain("Private upstream error body.");
  });

  it("keeps jitter within 0–250ms above the exponential delay", async () => {
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.999999);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(successfulGeminiResponse());
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2_249);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pendingResponse).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(Math.random).toHaveBeenCalledTimes(2);
  });

  it("extracts structured Google error metadata on a retried 503", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 503,
              status: "UNAVAILABLE",
              message: "Google backend temporarily unavailable.",
            },
          }),
          { status: 503 },
        ),
      )
      .mockResolvedValueOnce(successfulGeminiResponse());
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await pendingResponse).status).toBe(200);
    expect(console.warn).toHaveBeenCalledWith(
      "[Gemini] transient provider response; retrying",
      expect.objectContaining({
        status: 503,
        attempt: 1,
        googleErrorStatus: "UNAVAILABLE",
        googleErrorCode: 503,
        googleErrorMessage: "Google backend temporarily unavailable.",
      }),
    );
  });

  it("handles malformed upstream error bodies without retrying non-retryable 4xx responses", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Malformed private upstream body.", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: "AI provider returned HTTP 400.",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(console.error).toHaveBeenCalledWith(
      "[Gemini] provider error",
      expect.objectContaining({
        status: 400,
        attempt: 1,
        errorType: "http_error",
      }),
    );
    expect(diagnosticLogText()).not.toContain("Malformed private upstream body.");
    expect(diagnosticLogText()).not.toContain("googleErrorMessage");
  });

  it("redacts keys and questions from structured upstream error messages", async () => {
    const upstreamMessage = `Unavailable for ${question}; key ${apiKey}. ${"x".repeat(200)}`;
    const upstreamBody = JSON.stringify({
      error: {
        code: 400,
        status: "INVALID_ARGUMENT",
        message: upstreamMessage,
      },
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(upstreamBody, { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});

    expect(response.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
    expect(diagnosticLogText()).not.toContain(upstreamBody);
    expect(diagnosticLogText()).toContain("[redacted]");
    const providerErrorCall = vi
      .mocked(console.error)
      .mock.calls.find(([event]) => event === "[Gemini] provider error");
    const loggedMessage = (
      providerErrorCall?.[1] as { googleErrorMessage?: string } | undefined
    )?.googleErrorMessage;
    expect(loggedMessage).toBeDefined();
    expect(loggedMessage?.length).toBeLessThanOrEqual(160);
  });

  it("does not start a retry when the overall timeout expires during backoff", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((resolve, reject) => {
          const responseTimer = setTimeout(
            () => resolve(new Response(null, { status: 503 })),
            44_500,
          );
          init?.signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(responseTimer);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(44_500);
    expect(fetchMock).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(500);

    const response = await pendingResponse;
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: "The AI provider timed out. Please retry.",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("returns a controlled failure after three consecutive 503 responses", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response("Private upstream error body.", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);

    const response = await pendingResponse;
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      providerStatus: "provider-error",
      error: "AI provider returned HTTP 503.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(console.error).toHaveBeenCalledWith(
      "[Gemini] provider error",
      expect.objectContaining({
        phase: "response_headers",
        status: 503,
        errorType: "http_error",
        attempt: 3,
      }),
    );
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
    expect(diagnosticLogText()).not.toContain("Private upstream error body.");
  });

  it("retries a 429 response and does not retry other 4xx responses", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const retryableFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(successfulGeminiResponse());
    vi.stubGlobal("fetch", retryableFetch);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await pendingResponse).status).toBe(200);
    expect(retryableFetch).toHaveBeenCalledTimes(2);

    const nonRetryableFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Private upstream error body.", { status: 401 }));
    vi.stubGlobal("fetch", nonRetryableFetch);

    const nonRetryableResponse = await server.fetch(
      growthChatRequest(),
      { GEMINI_API_KEY: apiKey },
      {},
    );
    expect(nonRetryableResponse.status).toBe(502);
    expect(await nonRetryableResponse.json()).toMatchObject({
      error: "AI provider returned HTTP 401.",
    });
    expect(nonRetryableFetch).toHaveBeenCalledOnce();
  });

  it("retries transient network failures but does not retry an intentional abort", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const networkFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("Private network detail."))
      .mockResolvedValueOnce(successfulGeminiResponse());
    vi.stubGlobal("fetch", networkFetch);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect((await pendingResponse).status).toBe(200);
    expect(networkFetch).toHaveBeenCalledTimes(2);
    expect(diagnosticLogText()).not.toContain("Private network detail.");

    const abortFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException("Aborted", "AbortError"));
    vi.stubGlobal("fetch", abortFetch);

    const abortResponse = await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    expect(abortResponse.status).toBe(502);
    expect(abortFetch).toHaveBeenCalledOnce();

    vi.mocked(console.info).mockClear();
    vi.mocked(console.warn).mockClear();
    vi.mocked(console.error).mockClear();

    const failingNetworkFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("Private network detail."));
    vi.stubGlobal("fetch", failingNetworkFetch);

    const failedRequest = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);
    const failedResponse = await failedRequest;
    expect(failedResponse.status).toBe(502);
    expect(await failedResponse.json()).toMatchObject({
      error: "The AI provider request failed. Please retry.",
    });
    expect(failingNetworkFetch).toHaveBeenCalledTimes(3);
    expect(diagnosticLogText()).not.toContain("Private network detail.");
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
  });

  it("logs sanitized details for upstream and transport errors", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response("Private upstream error body.", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    const pendingResponse = server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(2_000);
    const response = await pendingResponse;

    expect(response.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(console.error).toHaveBeenCalledWith(
      "[Gemini] provider error",
      expect.objectContaining({ phase: "response_headers", status: 503, errorType: "http_error" }),
    );
    expect(diagnosticLogText()).not.toContain(apiKey);
    expect(diagnosticLogText()).not.toContain(question);
    expect(diagnosticLogText()).not.toContain("Private upstream error body.");

    vi.mocked(console.error).mockClear();
    fetchMock.mockRejectedValueOnce(new Error("Private transport error."));
    await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});

    expect(console.error).toHaveBeenCalledWith(
      "[Gemini] provider error",
      expect.objectContaining({ phase: "fetch", errorType: "provider_error" }),
    );
    expect(diagnosticLogText()).not.toContain("Private transport error.");
  });

  it("sends approved budget and attendee-mix context without invented budget shares", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: "Grounded test response.",
                      recommendations: [],
                      proposedActions: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await server.fetch(growthChatRequest(), { GEMINI_API_KEY: apiKey }, {});
    expect(response.status).toBe(200);

    const requestBody = fetchMock.mock.calls[0]?.[1]?.body;
    expect(typeof requestBody).toBe("string");
    if (typeof requestBody !== "string") throw new Error("Gemini request body was not captured.");
    const request = JSON.parse(requestBody) as {
      contents: { parts: { text: string }[] }[];
    };
    const prompt = request.contents[0]?.parts[0]?.text;
    expect(prompt).toBeDefined();
    if (!prompt) throw new Error("Gemini prompt was not captured.");

    const contextMarker = "\nContext: ";
    const contextStart = prompt.lastIndexOf(contextMarker);
    expect(contextStart).toBeGreaterThan(0);
    const context = JSON.parse(
      prompt.slice(contextStart + contextMarker.length),
    ) as GrowthChatContext;

    expect(context.approvedBudgetPlan).toEqual(APPROVED_BUDGET_PLAN);
    expect(context.approvedBudgetPlan.conditionalScaleUpReserveIsUpfront).toBe(false);
    expect(context.approvedBudgetPlan.acquisitionAllocationInr).toBe(145_000);
    expect(context.approvedBudgetPlan.attendanceRecoveryAllocationInr).toBe(20_000);
    expect(context.approvedBudgetPlan.initialExecutionBudgetInr).toBe(165_000);
    expect(context.approvedBudgetPlan.contingencyReserveInr).toBe(25_000);
    expect(context.approvedBudgetPlan.conditionalScaleUpReserveInr).toBe(110_000);
    expect(context.approvedBudgetPlan.totalBudgetCeilingInr).toBe(300_000);
    expect(context.assumptions.baseRecovery).toBe(40);
    expect(context.prioritisation).toEqual({ status: "not_provided", scores: null });
    expect(context.strategyPlan.acquisitionAllocationBasis).toBe(
      "required incremental acquisition attendees",
    );
    expect(
      context.strategyPlan.acquisitionChannelMix.map(
        ({ channel, acquisitionAttendeeSharePercent }) => ({
          channel,
          acquisitionAttendeeSharePercent,
        }),
      ),
    ).toEqual([
      { channel: "College Partnerships", acquisitionAttendeeSharePercent: 35 },
      { channel: "Peer Referrals", acquisitionAttendeeSharePercent: 30 },
      { channel: "Campus Ambassadors", acquisitionAttendeeSharePercent: 20 },
      { channel: "Community-led", acquisitionAttendeeSharePercent: 15 },
    ]);
    expect(prompt).toContain("No per-channel budget percentages are supplied.");
    expect(prompt).toContain(
      "Treat that reserve as conditional, not as upfront or part of initial execution.",
    );
    expect(prompt).toContain("Do not invent scores or infer them from historical CAC.");
  });
});
