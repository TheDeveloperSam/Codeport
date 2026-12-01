export const exportTargets = [
  { id: "nextjs", name: "Next.js", framework: "Next.js", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "astro", name: "Astro", framework: "Astro", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "react", name: "React", framework: "React", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "vite", name: "Vite", framework: "Vite", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "vue-vite", name: "Vue + Vite", framework: "Vue", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "nuxt", name: "Nuxt", framework: "Nuxt", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "react-router", name: "React Router", framework: "React Router", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "svelte", name: "Svelte / SvelteKit", framework: "SvelteKit", languages: ["typescript", "javascript"], assetModes: ["cdn", "local"] },
  { id: "angular", name: "Angular", framework: "Angular", languages: ["typescript"], assetModes: ["cdn", "local"] },
  { id: "static-html", name: "Static HTML/CSS/JavaScript", framework: "Static", languages: ["javascript"], assetModes: ["cdn", "local"] },
] as const;

export type ExportTargetId = (typeof exportTargets)[number]["id"];
export type AssetMode = "cdn" | "local";

export function getExportTarget(id: string) {
  return exportTargets.find((target) => target.id === id);
}
