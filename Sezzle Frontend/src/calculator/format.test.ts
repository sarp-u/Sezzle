import { describe, expect, it } from "vitest";
import { formatValue } from "./format";

describe("formatValue", () => {
  it("formats integers and decimals", () => {
    expect(formatValue(0)).toBe("0");
    expect(formatValue(15)).toBe("15");
    expect(formatValue(-42)).toBe("-42");
    expect(formatValue(0.5)).toBe("0.5");
  });

  it("normalises negative zero", () => {
    expect(formatValue(-0)).toBe("0");
  });

  it("uses exponential notation for very large numbers", () => {
    expect(formatValue(1e21)).toBe("1e+21");
    expect(formatValue(1.23e21)).toBe("1.23e+21");
  });

  it("uses exponential notation for very small numbers", () => {
    expect(formatValue(1e-10)).toBe("1e-10");
    expect(formatValue(-2.5e-12)).toBe("-2.5e-12");
  });

  it("falls back for non-finite values", () => {
    expect(formatValue(Number.NaN)).toBe("Error");
    expect(formatValue(Number.POSITIVE_INFINITY)).toBe("Error");
  });
});
