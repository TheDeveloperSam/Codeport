import sharp from "sharp";
import { optimize } from "svgo";

export type AssetAnalysis = {
  format: string;
  width: number;
  height: number;
  channels: number;
  hasAlpha: boolean;
  originalBytes: number;
  optimizedBytes: number;
  optimizedSvg?: string;
};

const MAX_ASSET_BYTES = 512 * 1024;

/** Inspect a bounded image and optimize SVG input without changing raster assets. */
export async function analyzeAsset(data: Uint8Array): Promise<AssetAnalysis> {
  const input = Buffer.from(data);
  if (input.length === 0 || input.length > MAX_ASSET_BYTES) {
    throw new Error("Asset must be between 1 byte and 512 KB.");
  }

  const metadata = await sharp(input, { limitInputPixels: 40_000_000, animated: false }).metadata();
  if (!metadata.format || !metadata.width || !metadata.height) {
    throw new Error("Unsupported or invalid image asset.");
  }

  const base: AssetAnalysis = {
    format: metadata.format,
    width: metadata.width,
    height: metadata.height,
    channels: metadata.channels ?? 0,
    hasAlpha: metadata.hasAlpha ?? false,
    originalBytes: input.length,
    optimizedBytes: input.length,
  };

  if (metadata.format !== "svg") return base;

  const svg = input.toString("utf8");
  const optimizedSvg = optimize(svg, { multipass: false }).data;
  return {
    ...base,
    optimizedBytes: Buffer.byteLength(optimizedSvg),
    optimizedSvg,
  };
}

export const assetLimits = { maxBytes: MAX_ASSET_BYTES, maxPixels: 40_000_000 } as const;
