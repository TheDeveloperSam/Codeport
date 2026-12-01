import { universalProjectSchema } from "@codeport/universal-ir";

export type ValidationDiagnostic = {
  code: string;
  severity: "error" | "warning" | "info";
  path: string;
  message: string;
};

export type ProjectSummary = {
  pages: number;
  components: number;
  assets: number;
  nodes: number;
  interactions: number;
  forms: number;
  dataModels: number;
};

export type ProjectValidation = {
  valid: boolean;
  project: { id: string; name: string; irVersion: string } | null;
  summary: ProjectSummary | null;
  diagnostics: ValidationDiagnostic[];
};

export function validateProject(input: unknown): ProjectValidation {
  const parsed = universalProjectSchema.safeParse(input);
  if (!parsed.success) {
    return {
      valid: false,
      project: null,
      summary: null,
      diagnostics: parsed.error.issues.map((issue) => ({
        code: `ir.${issue.code}`,
        severity: "error" as const,
        path: `/${issue.path.map(String).map((part) => part.replace(/~/g, "~0").replace(/\//g, "~1")).join("/")}`,
        message: issue.message,
      })),
    };
  }

  const project = parsed.data;
  const diagnostics: ValidationDiagnostic[] = [];
  const add = (code: string, severity: ValidationDiagnostic["severity"], path: string, message: string) => {
    diagnostics.push({ code, severity, path, message });
  };
  const routes = new Set<string>();
  const pageIds = new Set(project.pages.map((page) => page.id));
  const assetIds = new Set(project.assets.map((asset) => asset.id));
  const componentIds = new Set(project.components.map((component) => component.id));
  const usedAssets = new Set<string>();
  let nodes = 0;
  let interactions = 0;

  if (project.pages.length === 0) add("project.no_pages", "warning", "/pages", "The project has no pages to export.");

  for (const [pageIndex, page] of project.pages.entries()) {
    const basePath = `/pages/${pageIndex}`;
    if (routes.has(page.route)) add("page.duplicate_route", "error", `${basePath}/route`, `The route '${page.route}' is used more than once.`);
    routes.add(page.route);
    const walk = (node: typeof page.root, nodePath: string) => {
      nodes += 1;
      interactions += node.interactions.length;
      if (node.kind === "image" && !node.attributes.alt) add("asset.missing_alt", "warning", nodePath, "Images should include alternative text.");
      if (node.assetId) {
        usedAssets.add(node.assetId);
        if (!assetIds.has(node.assetId)) add("asset.reference_missing", "error", `${nodePath}/assetId`, `Asset '${node.assetId}' is not declared in the project.`);
      }
      if (node.kind === "component" && node.componentId && !componentIds.has(node.componentId)) {
        add("component.reference_missing", "error", `${nodePath}/componentId`, `Component '${node.componentId}' is not declared in the project.`);
      }
      for (const [ruleIndex, rule] of node.responsive.entries()) {
        if (!project.tokens.breakpoints[rule.breakpoint]) add("responsive.breakpoint_missing", "warning", `${nodePath}/responsive/${ruleIndex}/breakpoint`, `Breakpoint '${rule.breakpoint}' has no project token.`);
        if (rule.minWidth !== undefined && rule.maxWidth !== undefined && rule.minWidth > rule.maxWidth) {
          add("responsive.invalid_range", "error", `${nodePath}/responsive/${ruleIndex}`, "The minimum width must not exceed the maximum width.");
        }
      }
      node.children.forEach((child, childIndex) => walk(child, `${nodePath}/children/${childIndex}`));
    };
    walk(page.root, `${basePath}/root`);
  }

  for (const [componentIndex, component] of project.components.entries()) walkComponent(component.root, `/components/${componentIndex}/root`);
  for (const [assetIndex, asset] of project.assets.entries()) {
    if (!usedAssets.has(asset.id)) add("asset.unused", "info", `/assets/${assetIndex}`, `Asset '${asset.id}' is not referenced by a page or component.`);
  }
  for (const [formIndex, form] of project.forms.entries()) {
    if (!pageIds.has(form.pageId)) add("form.page_missing", "error", `/forms/${formIndex}/pageId`, `Form refers to unknown page '${form.pageId}'.`);
  }

  const summary = {
    pages: project.pages.length,
    components: project.components.length,
    assets: project.assets.length,
    nodes,
    interactions,
    forms: project.forms.length,
    dataModels: project.dataModels.length,
  };
  return {
    valid: !diagnostics.some((diagnostic) => diagnostic.severity === "error"),
    project: { id: project.id, name: project.name, irVersion: project.irVersion },
    summary,
    diagnostics,
  };

  function walkComponent(node: typeof project.components[number]["root"], nodePath: string) {
    nodes += 1;
    interactions += node.interactions.length;
    if (node.kind === "image" && !node.attributes.alt) add("asset.missing_alt", "warning", nodePath, "Images should include alternative text.");
    if (node.assetId) {
      usedAssets.add(node.assetId);
      if (!assetIds.has(node.assetId)) add("asset.reference_missing", "error", `${nodePath}/assetId`, `Asset '${node.assetId}' is not declared in the project.`);
    }
    if (node.kind === "component" && node.componentId && !componentIds.has(node.componentId)) {
      add("component.reference_missing", "error", `${nodePath}/componentId`, `Component '${node.componentId}' is not declared in the project.`);
    }
    for (const [ruleIndex, rule] of node.responsive.entries()) {
      if (!project.tokens.breakpoints[rule.breakpoint]) add("responsive.breakpoint_missing", "warning", `${nodePath}/responsive/${ruleIndex}/breakpoint`, `Breakpoint '${rule.breakpoint}' has no project token.`);
      if (rule.minWidth !== undefined && rule.maxWidth !== undefined && rule.minWidth > rule.maxWidth) {
        add("responsive.invalid_range", "error", `${nodePath}/responsive/${ruleIndex}`, "The minimum width must not exceed the maximum width.");
      }
    }
    node.children.forEach((child, childIndex) => walkComponent(child, `${nodePath}/children/${childIndex}`));
  }
}
