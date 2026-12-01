import { z } from "zod";

export const irVersionSchema = z.literal("1.0");

export const provenanceSchema = z.object({
  origin: z.enum(["extracted", "inferred", "reconstructed", "user-authored"]),
  sourceId: z.string().optional(),
  sourcePath: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  note: z.string().optional(),
});

export const sourcedValueSchema = <T extends z.ZodType>(value: T) =>
  z.object({ value, provenance: provenanceSchema });

const boxSchema = z.object({
  top: z.number().optional(),
  right: z.number().optional(),
  bottom: z.number().optional(),
  left: z.number().optional(),
});

export const layoutSchema = z.object({
  display: z.enum(["block", "flex", "grid", "inline", "inline-flex", "none"]).optional(),
  position: z.enum(["static", "relative", "absolute", "fixed", "sticky"]).optional(),
  width: z.union([z.number(), z.string()]).optional(),
  height: z.union([z.number(), z.string()]).optional(),
  minWidth: z.union([z.number(), z.string()]).optional(),
  maxWidth: z.union([z.number(), z.string()]).optional(),
  minHeight: z.union([z.number(), z.string()]).optional(),
  maxHeight: z.union([z.number(), z.string()]).optional(),
  margin: boxSchema.optional(),
  padding: boxSchema.optional(),
  gap: z.number().optional(),
  rowGap: z.number().optional(),
  columnGap: z.number().optional(),
  flexDirection: z.enum(["row", "row-reverse", "column", "column-reverse"]).optional(),
  flexWrap: z.enum(["nowrap", "wrap", "wrap-reverse"]).optional(),
  alignItems: z.string().optional(),
  justifyContent: z.string().optional(),
  gridTemplateColumns: z.string().optional(),
  gridTemplateRows: z.string().optional(),
  gridArea: z.string().optional(),
  inset: boxSchema.optional(),
  zIndex: z.number().optional(),
  overflow: z.enum(["visible", "hidden", "clip", "scroll", "auto"]).optional(),
});

export const typographySchema = z.object({
  family: z.string().optional(),
  size: z.union([z.number(), z.string()]).optional(),
  weight: z.union([z.number(), z.string()]).optional(),
  lineHeight: z.union([z.number(), z.string()]).optional(),
  letterSpacing: z.union([z.number(), z.string()]).optional(),
  textAlign: z.enum(["left", "center", "right", "justify", "start", "end"]).optional(),
  textTransform: z.string().optional(),
  textDecoration: z.string().optional(),
});

export const visualStyleSchema = z.object({
  color: z.string().optional(),
  backgroundColor: z.string().optional(),
  backgroundImage: z.string().optional(),
  opacity: z.number().min(0).max(1).optional(),
  borderColor: z.string().optional(),
  borderWidth: z.union([z.number(), z.string()]).optional(),
  borderStyle: z.string().optional(),
  borderRadius: z.union([z.number(), z.string()]).optional(),
  boxShadow: z.string().optional(),
  typography: typographySchema.optional(),
  customProperties: z.record(z.string(), z.string()).default({}),
});

export const animationSchema = z.object({
  id: z.string().min(1),
  trigger: z.enum(["load", "hover", "focus", "click", "scroll", "custom"]),
  name: z.string().optional(),
  durationMs: z.number().nonnegative().optional(),
  delayMs: z.number().nonnegative().optional(),
  easing: z.string().optional(),
  iterations: z.union([z.number().positive(), z.literal("infinite")]).optional(),
  properties: z.record(z.string(), z.union([z.string(), z.number()])),
  provenance: provenanceSchema,
});

export const responsiveRuleSchema = z.object({
  breakpoint: z.string().min(1),
  minWidth: z.number().nonnegative().optional(),
  maxWidth: z.number().nonnegative().optional(),
  visible: z.boolean().optional(),
  layout: layoutSchema.partial().optional(),
  style: visualStyleSchema.partial().optional(),
});

export type UniversalNode = {
  id: string;
  kind: "element" | "text" | "image" | "video" | "svg" | "component" | "slot" | "form" | "link";
  tag?: string;
  name?: string;
  text?: string;
  assetId?: string;
  componentId?: string;
  attributes: Record<string, string | number | boolean>;
  layout?: z.infer<typeof layoutSchema>;
  style?: z.infer<typeof visualStyleSchema>;
  responsive: z.infer<typeof responsiveRuleSchema>[];
  interactions: z.infer<typeof animationSchema>[];
  fieldProvenance: Record<string, z.infer<typeof provenanceSchema>>;
  sourceMetadata: Record<string, unknown>;
  children: UniversalNode[];
};

export const universalNodeSchema: z.ZodType<UniversalNode> = z.lazy(() =>
  z.object({
    id: z.string().min(1),
    kind: z.enum(["element", "text", "image", "video", "svg", "component", "slot", "form", "link"]),
    tag: z.string().optional(),
    name: z.string().optional(),
    text: z.string().optional(),
    assetId: z.string().optional(),
    componentId: z.string().optional(),
    attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
    layout: layoutSchema.optional(),
    style: visualStyleSchema.optional(),
    responsive: z.array(responsiveRuleSchema).default([]),
    interactions: z.array(animationSchema).default([]),
    fieldProvenance: z.record(z.string(), provenanceSchema).default({}),
    sourceMetadata: z.record(z.string(), z.unknown()).default({}),
    children: z.array(universalNodeSchema).default([]),
  }),
);

export const assetSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["image", "svg", "video", "font", "file"]),
  sourceUrl: z.string().url().optional(),
  mediaType: z.string().optional(),
  fileName: z.string().optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  hash: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  provenance: provenanceSchema,
});

export const universalPageSchema = z.object({
  id: z.string().min(1),
  route: z.string().regex(/^\//),
  title: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  root: universalNodeSchema,
  provenance: provenanceSchema,
});

export const reusableComponentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  root: universalNodeSchema,
  provenance: provenanceSchema,
});

export const universalProjectSchema = z.object({
  irVersion: irVersionSchema,
  id: z.string().min(1),
  name: z.string().min(1),
  source: z.object({
    platform: z.string().min(1),
    projectId: z.string().optional(),
    url: z.string().url().optional(),
    extractedAt: z.string().datetime(),
    metadata: z.record(z.string(), z.unknown()).default({}),
  }),
  pages: z.array(universalPageSchema),
  components: z.array(reusableComponentSchema).default([]),
  assets: z.array(assetSchema).default([]),
  tokens: z.object({
    colors: z.record(z.string(), sourcedValueSchema(z.string())).default({}),
    spacing: z.record(z.string(), sourcedValueSchema(z.union([z.number(), z.string()]))).default({}),
    typography: z.record(z.string(), sourcedValueSchema(typographySchema)).default({}),
    breakpoints: z.record(z.string(), sourcedValueSchema(z.number().nonnegative())).default({}),
  }).default({ colors: {}, spacing: {}, typography: {}, breakpoints: {} }),
  dataModels: z.array(z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    fields: z.array(z.object({ id: z.string(), name: z.string(), type: z.string(), required: z.boolean().default(false) })),
    provenance: provenanceSchema,
  })).default([]),
  forms: z.array(z.object({
    id: z.string(),
    pageId: z.string(),
    nodeId: z.string(),
    method: z.enum(["get", "post", "put", "patch", "delete"]).optional(),
    action: z.string().optional(),
    fields: z.array(z.object({ id: z.string(), name: z.string(), type: z.string(), required: z.boolean().default(false) })),
  })).default([]),
  navigation: z.array(z.object({ id: z.string(), label: z.string(), href: z.string(), pageId: z.string().optional() })).default([]),
  provenance: provenanceSchema,
});

export type Provenance = z.infer<typeof provenanceSchema>;
export type UniversalProject = z.infer<typeof universalProjectSchema>;
export type UniversalPage = z.infer<typeof universalPageSchema>;
export type Asset = z.infer<typeof assetSchema>;

export function validateUniversalProject(input: unknown) {
  return universalProjectSchema.safeParse(input);
}
