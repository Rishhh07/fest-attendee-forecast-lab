import { describe, expect, it } from "vitest";

import {
  DEFAULT_GEMINI_MODEL,
  formatProviderStatus,
  normalizeCurrencyLabels,
  resolveGeminiModel,
} from "@/lib/growth-ai";

describe("Growth Copilot currency labels", () => {
  it("formats dollar and INR labels as rupees", () => {
    expect(normalizeCurrencyLabels("Peer referrals spent $19,000; CAC INR 69.09.")).toBe(
      "Peer referrals spent ₹19,000; CAC ₹69.09.",
    );
  });

  describe("Gemini model configuration", () => {
    it("defaults to the configured Gemini 3.8 Flash model", () => {
      expect(resolveGeminiModel("")).toBe("gemini-3.8-flash");
      expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.8-flash");
    });

    it("preserves an explicitly configured model override", () => {
      expect(resolveGeminiModel("gemini-custom-model")).toBe("gemini-custom-model");
    });
  });

  describe("Growth Copilot provider status", () => {
    it.each([
      ["checking", "untested", "Checking provider…"],
      ["gemini", "untested", "Gemini · Ready to test"],
      ["gemini", "connected", "Gemini · Connected"],
      ["gemini", "unavailable", "Gemini · Temporarily unavailable"],
      ["local", "untested", "Local analytics"],
      ["unknown", "untested", "Provider status unavailable"],
    ] as const)("maps %s with %s request health to %s", (provider, health, expected) => {
      expect(formatProviderStatus(provider, health)).toBe(expected);
    });
  });

  it("normalizes suffix currency labels without changing amounts", () => {
    expect(normalizeCurrencyLabels("Budget 300,000 INR and 69.09 USD.")).toBe(
      "Budget ₹300,000 and ₹69.09.",
    );
  });
});
