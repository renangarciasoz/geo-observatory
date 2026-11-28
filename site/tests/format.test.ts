import { describe, expect, it } from "vitest";
import { ordinal } from "@/lib/format";

describe("ordinal", () => {
  it("picks the English suffix, including the teens", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(2)).toBe("2nd");
    expect(ordinal(3)).toBe("3rd");
    expect(ordinal(4)).toBe("4th");
    expect(ordinal(11)).toBe("11th");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(13)).toBe("13th");
    expect(ordinal(21)).toBe("21st");
    expect(ordinal(61)).toBe("61st");
    expect(ordinal(72)).toBe("72nd");
    expect(ordinal(73.4)).toBe("73rd");
    expect(ordinal(100)).toBe("100th");
    expect(ordinal(111)).toBe("111th");
  });
});
