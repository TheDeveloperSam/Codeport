import { transform } from "lightningcss";
import type { UniversalProject } from "@codeport/universal-ir";

export type StyleInput = { css: string; sourceId?: string };
export type StyleAnalysis = { tokens: UniversalProject["tokens"]; warnings: string[] };

const colorProperties = new Set(["color", "background", "background-color", "border-color", "outline-color", "text-decoration-color", "fill", "stroke"]);
const spacingProperties = new Set(["margin", "margin-top", "margin-right", "margin-bottom", "margin-left", "padding", "padding-top", "padding-right", "padding-bottom", "padding-left", "gap", "row-gap", "column-gap"]);
const typographyProperties = new Set(["font-family", "font-size", "font-weight", "line-height", "letter-spacing"]);

function keyFor(name: string, fallback: string) {
  const cleaned = name.replace(/^--/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return cleaned || fallback;
}

function colorCandidate(value: string) {
  const normalized = value.trim().toLowerCase();
  if (["inherit", "initial", "unset", "revert", "currentcolor", "transparent"].includes(normalized)) return false;
  return /^#[\da-f]{3,8}$/i.test(normalized) || /^(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color)\(/i.test(normalized) || /^[a-z]{3,20}$/i.test(normalized);
}

function pixelValue(value: string) {
  const match = value.match(/^\s*(\d+(?:\.\d+)?)px\s*$/i);
  return match ? Number(match[1]) : undefined;
}

/** Lightning CSS parses and normalizes source before bounded token extraction. */
export function analyzeStyles(styles: StyleInput[]): StyleAnalysis {
  if (styles.length > 50) throw new Error("At most 50 stylesheets can be analyzed at once.");
  let totalLength = 0;
  const tokens: UniversalProject["tokens"] = { colors: {}, spacing: {}, typography: {}, breakpoints: {} };
  const warnings: string[] = [];
  const seenColors = new Set<string>();
  const seenSpacing = new Set<string>();
  const typography: Record<string, Partial<NonNullable<UniversalProject["tokens"]["typography"][string]["value"]>>> = {};

  for (const [index, input] of styles.entries()) {
    if (input.css.length > 1_000_000) throw new Error("A stylesheet exceeded the 1 MB size limit.");
    totalLength += input.css.length;
    if (totalLength > 5_000_000) throw new Error("Combined stylesheet content exceeded the 5 MB limit.");
    const sourceId = input.sourceId ?? `stylesheet:${index + 1}`;
    let normalized: string;
    try {
      normalized = transform({ filename: sourceId, code: Buffer.from(input.css), errorRecovery: false }).code.toString();
    } catch {
      warnings.push(`Stylesheet ${index + 1} could not be parsed and was skipped.`);
      continue;
    }
    const sourcePath = (offset: number) => `${sourceId}:${normalized.slice(0, offset).split("\n").length}`;
    const declarations = /(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+)\s*;/gi;
    for (const match of normalized.matchAll(declarations)) {
      const property = match[1]!.toLowerCase();
      const value = match[2]!.trim();
      const provenance = { origin: "extracted" as const, sourceId, sourcePath: sourcePath(match.index ?? 0) };
      const variable = property.startsWith("--");
      if ((variable && /(?:color|colour|brand|foreground|background|accent)/i.test(property) || colorProperties.has(property)) && colorCandidate(value)) {
        const identity = value.toLowerCase();
        if (!seenColors.has(identity)) {
          const key = keyFor(variable ? property : value, `color-${Object.keys(tokens.colors).length + 1}`);
          tokens.colors[key] = { value, provenance };
          seenColors.add(identity);
        }
      }
      if ((variable && /(?:spacing|space|gap)/i.test(property) || spacingProperties.has(property))) {
        for (const part of value.split(/\s+/).filter((item) => /^(?:\d*\.)?\d+(?:px|rem|em|vw|vh|%|ch|ex)$/i.test(item))) {
          if (seenSpacing.has(part)) continue;
          seenSpacing.add(part);
          const key = keyFor(variable ? property : part, `spacing-${Object.keys(tokens.spacing).length + 1}`);
          tokens.spacing[key] = { value: pixelValue(part) ?? part, provenance };
        }
      }
      if ((variable && /(?:font-family|font-size|font-weight|line-height|letter-spacing)/i.test(property) || typographyProperties.has(property))) {
        const field = property.includes("family") ? "family" : property.includes("size") ? "size" : property.includes("weight") ? "weight" : property.includes("line-height") ? "lineHeight" : "letterSpacing";
        const key = keyFor(variable ? property : "default", "default");
        const entry = typography[key] ??= {};
        entry[field] = value;
        tokens.typography[key] = { value: { ...tokens.typography[key]?.value, ...entry }, provenance };
      }
    }
    const breakpoints = /@media\s*\([^)]*?(?:min-width\s*:\s*(\d+(?:\.\d+)?)px|width\s*>=\s*(\d+(?:\.\d+)?)px)[^)]*\)/gi;
    for (const match of normalized.matchAll(breakpoints)) {
      const width = Number(match[1] ?? match[2]);
      const key = `min-${width}px`;
      tokens.breakpoints[key] ??= { value: width, provenance: { origin: "extracted", sourceId, sourcePath: sourcePath(match.index ?? 0) } };
    }
  }
  return { tokens, warnings };
}
