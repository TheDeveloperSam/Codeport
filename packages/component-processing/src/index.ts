import { createHash } from "node:crypto";
import { universalProjectSchema, type UniversalNode, type UniversalProject } from "@codeport/universal-ir";

export type ComponentSuggestion = {
  id: string;
  name: string;
  description: string;
  root: UniversalNode;
  occurrenceNodeIds: string[];
  occurrences: number;
  nodeCount: number;
  confidence: number;
  provenance: { origin: "inferred"; confidence: number; note: string };
};

export type ComponentInference = { suggestions: ComponentSuggestion[]; warnings: string[] };
const MAX_NODES = 20_000;
const MAX_SUGGESTIONS = 100;

function structuralShape(node: UniversalNode): unknown {
  const { id: _id, fieldProvenance: _fieldProvenance, sourceMetadata: _sourceMetadata, ...shape } = node;
  return {
    ...shape,
    interactions: node.interactions.map(({ id: _animationId, provenance: _provenance, ...interaction }) => interaction),
    children: node.children.map(structuralShape),
  };
}

function componentName(node: UniversalNode) {
  const tag = node.tag?.toLowerCase() ?? node.kind;
  const classValue = node.attributes.class ?? node.attributes.className;
  const className = typeof classValue === "string" ? classValue.trim().split(/\s+/)[0] : undefined;
  return className ? `${className} ${tag}` : `${tag[0]?.toUpperCase()}${tag.slice(1)} component`;
}

/** Suggest exact repeated Universal IR subtrees; does not mutate the supplied project. */
export function inferComponents(input: unknown, options: { minOccurrences?: number; minNodes?: number } = {}): ComponentInference {
  const parsed = universalProjectSchema.safeParse(input);
  if (!parsed.success) throw new Error("A valid Universal IR project is required for component inference.");
  const minOccurrences = options.minOccurrences ?? 2;
  const minNodes = options.minNodes ?? 3;
  if (!Number.isInteger(minOccurrences) || minOccurrences < 2 || minOccurrences > 20) throw new Error("minOccurrences must be an integer from 2 to 20.");
  if (!Number.isInteger(minNodes) || minNodes < 2 || minNodes > 100) throw new Error("minNodes must be an integer from 2 to 100.");

  const groups = new Map<string, { root: UniversalNode; ids: string[]; nodeCount: number }>();
  let visited = 0;
  let limitReached = false;
  const visit = (node: UniversalNode): number => {
    if (visited >= MAX_NODES) { limitReached = true; return 0; }
    visited += 1;
    let size = 1;
    for (const child of node.children) size += visit(child);
    if (size >= minNodes && size <= 100 && node.kind !== "text" && node.kind !== "component" && node.kind !== "slot") {
      const signature = JSON.stringify(structuralShape(node));
      const group = groups.get(signature) ?? { root: node, ids: [], nodeCount: size };
      group.ids.push(node.id);
      groups.set(signature, group);
    }
    return size;
  };
  for (const page of parsed.data.pages) { if (limitReached) break; visit(page.root); }
  for (const component of parsed.data.components) { if (limitReached) break; visit(component.root); }

  const suggestions = [...groups.entries()]
    .filter(([, group]) => group.ids.length >= minOccurrences)
    .sort((a, b) => b[1].ids.length - a[1].ids.length || b[1].nodeCount - a[1].nodeCount || a[0].localeCompare(b[0]))
    .slice(0, MAX_SUGGESTIONS)
    .map(([signature, group]) => {
      const id = `inferred_${createHash("sha256").update(signature).digest("hex").slice(0, 20)}`;
      const confidence = 0.98;
      return {
        id,
        name: componentName(group.root),
        description: `Structurally identical subtree found at ${group.ids.length} source nodes.`,
        root: group.root,
        occurrenceNodeIds: group.ids,
        occurrences: group.ids.length,
        nodeCount: group.nodeCount,
        confidence,
        provenance: { origin: "inferred" as const, confidence, note: "Exact normalized Universal IR subtree match; source nodes were not modified." },
      };
    });
  return { suggestions, warnings: limitReached ? [`Analysis stopped after ${MAX_NODES} nodes; remaining source nodes were skipped.`] : [] };
}

export function inferProjectComponents(project: UniversalProject, options?: { minOccurrences?: number; minNodes?: number }) {
  return inferComponents(project, options);
}
