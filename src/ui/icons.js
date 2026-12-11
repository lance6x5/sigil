/* Sigil · © 2026 Silverlight DevTech. All rights reserved. */
// @ts-check
// Status marks and small icons, drawn as inline SVG with one square stroke
// style. Each mark also carries text in the layout, so meaning never depends
// on colour alone.
import { svgEl } from "./dom.js";

/**
 * A check (match), a cross (mismatch), or a dash (nothing to compare), each
 * inside a square frame like a terminal status cell. The strokes draw
 * themselves in (see styles.css).
 * @param {"match" | "mismatch" | "missing"} kind
 * @returns {SVGElement}
 */
export function markIcon(kind) {
  const svg = svgEl("svg", { viewBox: "0 0 24 24", class: `mark mark-${kind}`, "aria-hidden": "true", focusable: "false" });
  svg.append(svgEl("rect", { x: 2, y: 2, width: 20, height: 20, class: "mark-ring" }));
  if (kind === "match") {
    svg.append(svgEl("path", { d: "M6.5 12.5l3.5 3.5 7.5-8", pathLength: 1, class: "mark-stroke" }));
  } else if (kind === "mismatch") {
    svg.append(
      svgEl("path", { d: "M7.5 7.5l9 9", pathLength: 1, class: "mark-stroke" }),
      svgEl("path", { d: "M16.5 7.5l-9 9", pathLength: 1, class: "mark-stroke" }),
    );
  } else {
    svg.append(svgEl("path", { d: "M7 12h10", pathLength: 1, class: "mark-stroke" }));
  }
  return svg;
}

/**
 * The cross on a "remove" button.
 * @returns {SVGElement}
 */
export function closeIcon() {
  return svgEl("svg", { viewBox: "0 0 24 24", class: "ico", "aria-hidden": "true", focusable: "false" }, [
    svgEl("path", { d: "M6 6l12 12M18 6L6 18" }),
  ]);
}
