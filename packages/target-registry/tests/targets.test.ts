import { describe, expect, it } from "vitest";
import { exportTargets, getExportTarget } from "../src";

describe("export target registry", () => {
  it("lists the ten agreed targets with mutually exclusive delivery modes", () => {
    expect(exportTargets).toHaveLength(10);
    for (const target of exportTargets) expect(target.assetModes).toEqual(["cdn", "local"]);
    expect(getExportTarget("remix")).toBeUndefined();
    expect(getExportTarget("react-router")?.name).toBe("React Router");
  });
});
