import type { UniversalProject } from "@codeport/universal-ir";
import { generateStaticHtml, type GeneratedFile } from "./static-html";

export type AngularGeneration = { files: GeneratedFile[]; warnings: string[] };
function routeFile(index: number) { return `src/app/pages/route-${String(index + 1).padStart(3, "0")}.component.ts`; }
function bodyContent(html: string) {
  const body = html.match(/<body>\s*([\s\S]*?)\s*<\/body>/i)?.[1];
  if (body === undefined) throw new Error("Generated static page did not contain a body.");
  return body;
}

/** Generate a standalone Angular application with router-backed IR pages. */
export function generateAngular(project: UniversalProject, options: { assetMode?: "cdn" | "local" } = {}): AngularGeneration {
  if (options.assetMode === "local") throw new Error("Local asset bundling is not available in the Angular generator yet; use assetMode 'cdn'.");
  const generated = generateStaticHtml(project, { assetMode: "cdn" });
  const pages = generated.files.filter((file) => file.path.endsWith(".html"));
  const files: GeneratedFile[] = pages.map((file, index) => ({
    path: routeFile(index),
    content: `import { Component } from "@angular/core";\n\n@Component({ selector: "codeport-route-${index + 1}", standalone: true, template: ${JSON.stringify('<div [innerHTML]="markup"></div>')} })\nexport class Route${index + 1}Component { readonly markup = ${JSON.stringify(bodyContent(file.content))}; }\n`,
  }));
  const routes = project.pages.map((page, index) => `  { path: ${JSON.stringify(page.route === "/" ? "" : page.route.replace(/^\//, ""))}, loadComponent: () => import(${JSON.stringify(`./pages/route-${String(index + 1).padStart(3, "0")}.component`)}).then((m) => m.Route${index + 1}Component) },`).join("\n");
  files.push(
    { path: "src/app/app.component.ts", content: `import { Component } from "@angular/core";\nimport { RouterOutlet } from "@angular/router";\n\n@Component({ selector: "codeport-root", standalone: true, imports: [RouterOutlet], template: "<router-outlet />" })\nexport class AppComponent {}\n` },
    { path: "src/app/app.routes.ts", content: `import type { Routes } from "@angular/router";\n\nexport const routes: Routes = [\n${routes}\n  { path: "**", redirectTo: "" },\n];\n` },
    { path: "src/main.ts", content: `import { bootstrapApplication } from "@angular/platform-browser";\nimport { provideRouter } from "@angular/router";\nimport { AppComponent } from "./app/app.component";\nimport { routes } from "./app/app.routes";\n\nbootstrapApplication(AppComponent, { providers: [provideRouter(routes)] }).catch((error) => console.error(error));\n` },
    { path: "src/index.html", content: `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${project.name.replace(/[&<>"']/g, "")}</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><codeport-root></codeport-root></body></html>\n` },
    { path: "src/styles.css", content: generated.files.find((file) => file.path === "styles.css")!.content },
    { path: "angular.json", content: `${JSON.stringify({
      "$schema": "./node_modules/@angular/cli/lib/config/schema.json",
      version: 1,
      newProjectRoot: "projects",
      projects: { [project.id.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "codeport-angular-export"]: { projectType: "application", root: "", sourceRoot: "src", architect: { build: { builder: "@angular/build:application", options: { browser: "src/main.ts", index: "src/index.html", tsConfig: "tsconfig.app.json", styles: ["src/styles.css"], outputPath: "dist" } } } } },
      cli: { analytics: false },
    }, null, 2)}\n` },
    { path: "tsconfig.json", content: `{"compileOnSave":false,"compilerOptions":{"outDir":"./dist/out-tsc","forceConsistentCasingInFileNames":true,"strict":true,"noImplicitOverride":true,"noPropertyAccessFromIndexSignature":true,"noImplicitReturns":true,"noFallthroughCasesInSwitch":true,"skipLibCheck":true,"isolatedModules":true,"experimentalDecorators":true,"importHelpers":true,"target":"ES2022","module":"preserve","moduleResolution":"bundler"}}\n` },
    { path: "tsconfig.app.json", content: `{"extends":"./tsconfig.json","compilerOptions":{"outDir":"./out-tsc/app","types":[]},"files":["src/main.ts"],"include":["src/**/*.d.ts"]}\n` },
    { path: "package.json", content: `${JSON.stringify({
      name: project.id.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "codeport-angular-export",
      private: true,
      scripts: { start: "ng serve", build: "ng build" },
      dependencies: { "@angular/common": "^22.3.0", "@angular/compiler": "^22.3.0", "@angular/core": "^22.3.0", "@angular/platform-browser": "^22.3.0", "@angular/router": "^22.3.0", rxjs: "^7.8.2", "zone.js": "^0.16.3" },
      devDependencies: { "@angular/build": "^22.3.0", "@angular/cli": "^22.3.0", "@angular/compiler-cli": "^22.3.0", typescript: "~6.0.3" },
    }, null, 2)}\n` },
    { path: "README.md", content: `# ${project.name}\n\nGenerated by Codeport as a standalone Angular application with router-backed pages.\n\n~~~sh\nnpm install\nnpm start\nnpm run build\n~~~\n\nThe production build is in dist. Configure the host to serve index.html for app routes. Assets use CDN URLs; local asset bundling is not supported.\n` },
  );
  return { files, warnings: generated.warnings };
}
