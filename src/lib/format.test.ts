import { describe, expect, it } from "vitest";
import { formatBytes, toPercent } from "./format";

describe("formatage", () => {
  it("formate les tailles en français", () => {
    expect(formatBytes(512)).toBe("512 o");
    expect(formatBytes(1024)).toBe("1 Ko");
    expect(formatBytes(1024 * 1024 * 1.2)).toBe("1,2 Mo");
    expect(formatBytes(Number.NaN)).toBe("");
  });

  it("borne les pourcentages", () => {
    expect(toPercent(null)).toBeNull();
    expect(toPercent(undefined)).toBeNull();
    expect(toPercent(0.567)).toBe(57);
    expect(toPercent(1.8)).toBe(100);
    expect(toPercent(-0.3)).toBe(0);
  });
});

