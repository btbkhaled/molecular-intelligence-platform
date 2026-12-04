/**
 * RDKit.js emits SVG with a white background rectangle and dark bond/atom
 * colors. On a dark interface we remove the background and remap the standard
 * atom colors so structures remain legible.
 */
export function recolorMoleculeSvg(svg: string, dark: boolean): string {
  let output = svg.replace(/fill:#FFFFFF/gi, "fill:transparent");

  if (!dark) {
    return output;
  }

  const colorMap: Record<string, string> = {
    "#000000": "#e7eef8",
    "#0000FF": "#60a5fa",
    "#FF0000": "#fb7185",
    "#33CC33": "#a3e635",
    "#00CC00": "#a3e635",
    "#CCCC00": "#fbbf24",
    "#7F7F7F": "#94a3b8",
    "#CC00CC": "#c084fc",
  };

  for (const [from, to] of Object.entries(colorMap)) {
    output = output.replace(new RegExp(from, "gi"), to);
  }

  return output;
}
