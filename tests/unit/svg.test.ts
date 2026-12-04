import { describe, expect, it } from "vitest";

import { recolorMoleculeSvg } from "@/lib/chem/svg";

const svg = `<svg><rect style="fill:#FFFFFF" /><path style="stroke:#000000" /><text style="fill:#0000FF">N</text></svg>`;

describe("SVG recoloring", () => {
  it("removes the white background", () => {
    expect(recolorMoleculeSvg(svg, false)).not.toContain("#FFFFFF");
  });

  it("keeps dark bonds in light mode", () => {
    expect(recolorMoleculeSvg(svg, false)).toContain("#000000");
  });

  it("recolors bonds and heteroatoms in dark mode", () => {
    const output = recolorMoleculeSvg(svg, true);
    expect(output).toContain("#e7eef8");
    expect(output).toContain("#60a5fa");
    expect(output).not.toContain("#000000");
    expect(output).not.toContain("#0000FF");
  });
});
