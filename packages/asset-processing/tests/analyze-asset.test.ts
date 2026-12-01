import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { analyzeAsset, assetLimits } from "../src/index";

describe("analyzeAsset", () => {
  it("reads raster dimensions and alpha metadata", async () => {
    const png = await sharp({ create: { width: 3, height: 2, channels: 4, background: { r: 40, g: 80, b: 120, alpha: 0.5 } } }).png().toBuffer();
    await expect(analyzeAsset(png)).resolves.toMatchObject({ format: "png", width: 3, height: 2, hasAlpha: true, originalBytes: png.length, optimizedBytes: png.length });
  });

  it("optimizes SVG and reports bounded output metadata", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><title>Test</title><rect width="10" height="10" fill="#ff0000"/></svg>');
    const result = await analyzeAsset(svg);
    expect(result).toMatchObject({ format: "svg", width: 10, height: 10, originalBytes: svg.length });
    expect(result.optimizedSvg).toContain("<svg");
    expect(result.optimizedSvg).toContain("<title>Test</title>");
    expect(result.optimizedBytes).toBe(Buffer.byteLength(result.optimizedSvg!));
  });

  it("rejects invalid and oversized input", async () => {
    await expect(analyzeAsset(Buffer.from("not an image"))).rejects.toThrow();
    await expect(analyzeAsset(Buffer.alloc(assetLimits.maxBytes + 1))).rejects.toThrow("512 KB");
  });
});
