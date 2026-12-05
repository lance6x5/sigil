/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Status marks. Each one also carries text in the layout, so meaning never
// depends on colour alone.
import { svgEl } from "./dom.js";

/**
 * A calm check (match), a clear cross (mismatch), or a dash (nothing to compare).
 * The strokes draw themselves in (see styles.css).
 * @param {"match" | "mismatch" | "missing"} kind
 * @returns {SVGElement}
 */
export function markIcon(kind) {
  const svg = svgEl("svg", { viewBox: "0 0 24 24", class: `mark mark-${kind}`, "aria-hidden": "true", focusable: "false" });
  svg.append(svgEl("circle", { cx: 12, cy: 12, r: 10.5, class: "mark-ring" }));
  if (kind === "match") {
    svg.append(svgEl("path", { d: "M7.3 12.6l3.1 3.1 6.4-6.7", pathLength: 1, class: "mark-stroke" }));
  } else if (kind === "mismatch") {
    svg.append(
      svgEl("path", { d: "M8.6 8.6l6.8 6.8", pathLength: 1, class: "mark-stroke" }),
      svgEl("path", { d: "M15.4 8.6l-6.8 6.8", pathLength: 1, class: "mark-stroke" }),
    );
  } else {
    svg.append(svgEl("path", { d: "M8 12h8", pathLength: 1, class: "mark-stroke" }));
  }
  return svg;
}
