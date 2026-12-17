import { describe, expect, it } from "vitest";
import { areaPath, bridgePath, linePath } from "./line-geometry";

const x = (i: number) => i * 10, y = (n: number) => 100 - n;

describe("line geometry", () => {
  it("draws straight between two samples and closes a lone one, as D3 does", () => {
    expect(linePath([1, 2], x, y)).toBe("M0,99L10,98");
    expect(linePath([5], x, y)).toBe("M0,95Z");
    expect(linePath([null, null], x, y)).toBeNull();
  });

  it("smooths through every sample without overshooting a peak", () => {
    const path = linePath([0, 10, 0], x, y)!;
    expect(path.startsWith("M0,100C")).toBe(true);
    // The peak's handles are level with it: its slope is flat.
    expect(path).toContain(",90,10,90C");
  });

  it("breaks the line at a gap and bridges it apart", () => {
    expect(linePath([1, 2, null, 4, 5], x, y)).toBe("M0,99L10,98M30,96L40,95");
    expect(bridgePath([1, 2, null, 4, 5], x, y)).toBe("M10,98L30,96");
  });

  it("closes an area back along its baseline", () => {
    expect(areaPath([3, 4], x, y)).toBe("M0,97L10,96L10,100L0,100Z");
    expect(areaPath([3, 4], x, y, [1, 2])).toBe("M0,97L10,96L10,98L0,99Z");
    expect(areaPath([2], x, y)).toBe("M0,98L0,100Z");
  });

  it("rounds to three decimals", () => {
    expect(linePath([1 / 3, 2 / 3], i => i / 3, n => n)).toBe("M0,0.333L0.333,0.667");
  });
});
