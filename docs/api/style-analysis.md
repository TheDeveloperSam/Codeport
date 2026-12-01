# Style analysis

`POST /v1/styles/analyze` parses CSS with PostCSS and extracts conservative design tokens for colors, spacing, typography, and pixel-based `min-width` media breakpoints. Each token includes extracted-source provenance. Malformed stylesheets are skipped with a generic warning; unsupported or ambiguous CSS values are ignored.

The request accepts up to 50 stylesheets with an optional source identifier. A stylesheet is limited to 1 MB and the combined input to 5 MB. The endpoint requires a Better Auth browser session or an API key with `exports:write` permission.

```json
{
  "styles": [
    { "sourceId": "https://example.com/site.css", "css": ":root { --color-brand: #2468ac; --spacing-md: 16px } @media (min-width: 768px) { main { gap: 8px } }" }
  ]
}
```

Single-page and crawled website imports also apply this analyzer to inline `<style>` blocks. Linked stylesheets are recorded as source metadata but are not fetched yet. The CLI exposes `codeport styles analyze --file styles.json`; the local MCP server exposes `analyze_styles`.
