import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Private archives and generated assets use Neon's S3-compatible Object Storage.
  // `neon deploy` provisions this bucket and injects endpoint credentials locally.
  buckets: {
    "codeport-exports": { access: "private" },
  },

  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
