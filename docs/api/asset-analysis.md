# Asset analysis

`POST /v1/assets/analyze` inspects an image supplied as raw base64. The endpoint reports format, dimensions, channel count, alpha support, and original/optimized byte counts. SVG assets also return an `optimizedSvg` value produced by SVGO; raster assets are inspected without being rewritten. This is the shared analysis primitive, not a storage endpoint.

Requests require a Codeport session or API key with `exports:write`. The decoded image limit is 512 KB and the pixel limit is 40 million. Invalid image data and unsupported formats return a generic `400 invalid_asset` response.

```json
{
  "dataBase64": "<base64-encoded image bytes>"
}
```

The CLI supports `codeport assets analyze --file image.svg`. The Codeport MCP server exposes the same API as `analyze_asset`. Both clients call the shared API and do not process image data locally.
