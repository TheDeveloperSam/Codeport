# Cloudflare readiness

The Codeport architecture selects Cloudflare R2 for generated archives and temporary assets. Cloudflare is also the intended edge firewall once Codeport has a proxied domain.

## Current account check (2026-11-30)

- The connected Cloudflare account is authenticated, but its zone inventory is empty. There is no Codeport domain/zone to protect with zone firewall rules.
- The R2 bucket-list endpoint returns HTTP 403 with Cloudflare error 10042: R2 must first be enabled in the Cloudflare Dashboard. No bucket was created.
- The account-level ruleset inventory contains Cloudflare's existing managed free ruleset (`http_request_firewall_managed`). This is Cloudflare's managed ruleset, not a custom Codeport firewall policy.
- No Cloudflare resources or settings were changed. Creating an R2 bucket requires account activation in the dashboard first; the API cannot perform that activation. Adding a zone and DNS is also required before zone-specific WAF rules can be attached.
- After activation, create the `codeport-exports` bucket and a bucket-scoped S3 credential. After the Codeport domain is added as a zone and proxied, configure narrowly scoped WAF rules and test in a non-blocking mode first.

The account and zone/ruleset inventories were rechecked through the Cloudflare MCP. R2 bucket listing still returns HTTP 403 / error 10042. No resources or settings were changed.
