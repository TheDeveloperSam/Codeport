# Component inference

`POST /v1/components/infer` scans a Universal IR project for repeated, structurally identical subtrees. It returns suggestions with a representative subtree, stable suggestion ID, matched source node IDs, occurrence count, confidence, and inferred provenance. By default, suggestions need at least two occurrences and three nodes.

This operation is advisory: it does not replace source nodes, alter the submitted project, or persist suggested components. Only exact matches are grouped; subtrees that differ in content, attributes, styles, layout, responsive rules, or interactions remain separate. Source node IDs and source metadata are excluded from the structural comparison.

Requests require a Codeport session or API key with `exports:write`. `minOccurrences` accepts 2–20; `minNodes` accepts 2–100. Analysis is bounded to 20,000 visited nodes, 100 nodes per candidate subtree, and 100 suggestions.

The CLI supports `codeport components infer --file project.json`. The Codeport MCP server exposes the same API as `infer_components`.
