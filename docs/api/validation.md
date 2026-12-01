# Universal IR validation and analysis

`POST /v1/validation` validates a Universal IR project and summarizes its page, component, asset, node, interaction, form, and data-model counts. It also reports schema issues and structural diagnostics such as duplicate routes, missing asset/component references, missing image alternative text, and unknown responsive breakpoints.

The endpoint requires a Better Auth session or a Codeport API key with `exports:write`. Schema and project issues are returned as diagnostics with JSON Pointer paths. `valid` is false when any diagnostic has severity `error`; warnings and informational messages do not make a project invalid.

```json
{
  "project": {
    "irVersion": "1.0",
    "id": "...",
    "name": "...",
    "source": {},
    "pages": [],
    "provenance": {}
  }
}
```

Use the same endpoint from the CLI with `codeport validate --file project.json`, or from MCP with the `validate_project` tool. Validation does not save or modify the project.
