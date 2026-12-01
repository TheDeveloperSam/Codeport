#!/usr/bin/env bun
import { createInterface } from "node:readline/promises";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { mkdir } from "node:fs/promises";
import { stdin, stdout } from "node:process";
import { emitKeypressEvents } from "node:readline";
import { universalProjectSchema } from "@codeport/universal-ir";
import { createCodeportClient, getV1ExportsByExportId, getV1ExportsByExportIdDownload, getV1Frameworks, getV1Projects, postV1AssetsAnalyze, postV1ComponentsInfer, postV1Exports, postV1Projects, postV1SourcesCrawl, postV1SourcesInspect, postV1StylesAnalyze, postV1Validation } from "@codeport/sdk";

const help = `Codeport CLI (early access)

Usage:
  codeport targets
  codeport projects list
  codeport projects create --name <name> [--description <text>]
  codeport source inspect --url <url>
  codeport source crawl --url <url> [--max-pages 1..10]
  codeport validate --file <universal-ir.json>
  codeport analyze --file <universal-ir.json>
  codeport styles analyze --file <styles.json>
  codeport assets analyze --file <image>
  codeport components infer --file <universal-ir.json> [--min-occurrences 2..20]
  codeport exports create --file <universal-ir.json> [--target static-html|vite|react|astro|vue-vite|nextjs|nuxt|react-router|svelte|angular] [--project-id <id>]
  codeport exports status --id <id>
  codeport exports download --id <id> [--out <archive.zip>]

Environment:
  CODEPORT_API_URL  API base URL (default http://localhost:4000)
  CODEPORT_API_KEY  API key for protected operations`;

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function print(data: unknown) {
  stdout.write(`${JSON.stringify(data, null, 2)}\n`);
}

async function chooseCommand(): Promise<string[]> {
  const choices = [
    { label: "List export targets", command: ["targets"] },
    { label: "List projects", command: ["projects", "list"] },
    { label: "Create a project", command: ["projects", "create"] },
    { label: "Inspect a public website", command: ["source", "inspect"] },
    { label: "Crawl a public website", command: ["source", "crawl"] },
  ];
  let selected = 0;
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  const render = () => {
    stdout.write("\x1b[2J\x1b[HCodeport — choose an action (↑/↓, Enter, q to quit)\n\n");
    choices.forEach((choice, index) => stdout.write(`${index === selected ? "›" : " "} ${choice.label}\n`));
  };
  render();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      stdin.off("keypress", onKeypress);
      stdin.setRawMode(false);
    };
    const onKeypress = (_text: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.name === "c" && key.ctrl || key.name === "q" || key.name === "escape") {
        cleanup();
        reject(new Error("Cancelled."));
      } else if (key.name === "up") {
        selected = (selected + choices.length - 1) % choices.length;
        render();
      } else if (key.name === "down") {
        selected = (selected + 1) % choices.length;
        render();
      } else if (key.name === "return" || key.name === "enter") {
        cleanup();
        resolve(choices[selected]!.command);
      }
    };
    stdin.on("keypress", onKeypress);
  });
}

async function run(args: string[]) {
  const [group, command] = args;
  if (!group && stdin.isTTY && stdout.isTTY) {
    await run(await chooseCommand());
    return;
  }
  if (!group || group === "help" || group === "--help" || group === "-h") {
    stdout.write(`${help}\n`);
    return;
  }

  const client = createCodeportClient({
    baseUrl: process.env.CODEPORT_API_URL,
    apiKey: process.env.CODEPORT_API_KEY,
  });
  if (group === "targets" && !command) {
    const result = await getV1Frameworks({ client });
    if (result.error) throw new Error("Could not load export targets.");
    print(result.data);
    return;
  }
  if (group === "projects" && command === "list") {
    const result = await getV1Projects({ client });
    if (result.error) throw new Error(`Could not list projects (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "projects" && command === "create") {
    let name = option(args, "--name");
    let description = option(args, "--description");
    if (!name && stdin.isTTY) {
      const prompt = createInterface({ input: stdin, output: stdout });
      try {
        name = (await prompt.question("Project name: ")).trim();
        description = (await prompt.question("Description (optional): ")).trim() || undefined;
      } finally {
        prompt.close();
      }
    }
    if (!name) throw new Error("Provide --name <name>.");
    const result = await postV1Projects({ client, body: { name, description } });
    if (result.error) throw new Error(`Could not create project (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "source" && command === "inspect") {
    let url = option(args, "--url");
    if (!url && stdin.isTTY) {
      const prompt = createInterface({ input: stdin, output: stdout });
      try {
        url = (await prompt.question("Public website URL: ")).trim();
      } finally {
        prompt.close();
      }
    }
    if (!url) throw new Error("Provide --url <url>.");
    const result = await postV1SourcesInspect({ client, body: { url } });
    if (result.error) throw new Error(`Could not inspect source (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "source" && command === "crawl") {
    let url = option(args, "--url");
    if (!url && stdin.isTTY) {
      const prompt = createInterface({ input: stdin, output: stdout });
      try { url = (await prompt.question("Public website URL: ")).trim(); } finally { prompt.close(); }
    }
    if (!url) throw new Error("Provide --url <url>.");
    const rawLimit = option(args, "--max-pages");
    const maxPages = rawLimit === undefined ? 5 : Number(rawLimit);
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 10) throw new Error("--max-pages must be an integer from 1 to 10.");
    const result = await postV1SourcesCrawl({ client, body: { url, maxPages } });
    if (result.error) throw new Error(`Could not crawl source (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if ((group === "validate" || group === "analyze") && !command) {
    const filePath = option(args, "--file");
    if (!filePath) throw new Error("Provide --file <universal-ir.json>.");
    let project: unknown;
    try {
      project = JSON.parse(await readFile(resolve(filePath), "utf8"));
    } catch {
      throw new Error("Could not read valid JSON from the project file.");
    }
    if (!project || typeof project !== "object" || Array.isArray(project)) throw new Error("The project file must contain a JSON object.");
    const result = await postV1Validation({ client, body: { project } });
    if (result.error) throw new Error(`Could not ${group} the project (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "styles" && command === "analyze") {
    const filePath = option(args, "--file");
    if (!filePath) throw new Error("Provide --file <styles.json> containing { styles: [{ css, sourceId? }] }.");
    let body: unknown;
    try { body = JSON.parse(await readFile(resolve(filePath), "utf8")); } catch { throw new Error("Could not read valid JSON from the styles file."); }
    const result = await postV1StylesAnalyze({ client, body: body as { styles: Array<{ css: string; sourceId?: string }> } });
    if (result.error) throw new Error(`Could not analyze styles (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "assets" && command === "analyze") {
    const filePath = option(args, "--file");
    if (!filePath) throw new Error("Provide --file <image> (maximum 512 KB).");
    const dataBase64 = (await readFile(resolve(filePath))).toString("base64");
    const result = await postV1AssetsAnalyze({ client, body: { dataBase64 } });
    if (result.error) throw new Error(`Could not analyze image asset (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "components" && command === "infer") {
    const filePath = option(args, "--file");
    if (!filePath) throw new Error("Provide --file <universal-ir.json>.");
    let project: unknown;
    try { project = JSON.parse(await readFile(resolve(filePath), "utf8")); } catch { throw new Error("Could not read valid JSON from the project file."); }
    const rawMinimum = option(args, "--min-occurrences");
    const minOccurrences = rawMinimum === undefined ? undefined : Number(rawMinimum);
    if (minOccurrences !== undefined && (!Number.isInteger(minOccurrences) || minOccurrences < 2 || minOccurrences > 20)) throw new Error("--min-occurrences must be an integer from 2 to 20.");
    const result = await postV1ComponentsInfer({ client, body: { project, minOccurrences } });
    if (result.error) throw new Error(`Could not infer reusable components (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "exports" && command === "create") {
    const filePath = option(args, "--file");
    if (!filePath) throw new Error("Provide --file <universal-ir.json>.");
    const targetOption = option(args, "--target") ?? "static-html";
    if (targetOption !== "static-html" && targetOption !== "vite" && targetOption !== "react" && targetOption !== "astro" && targetOption !== "vue-vite" && targetOption !== "nextjs" && targetOption !== "nuxt" && targetOption !== "react-router" && targetOption !== "svelte" && targetOption !== "angular") throw new Error("Supported targets are static-html, vite, react, astro, vue-vite, nextjs, nuxt, react-router, svelte, and angular.");
    const parsedProject = universalProjectSchema.safeParse(JSON.parse(await readFile(resolve(filePath), "utf8")));
    if (!parsedProject.success) throw new Error(`Invalid Universal IR project: ${parsedProject.error.issues[0]?.message ?? "schema validation failed"}`);
    const result = await postV1Exports({ client, body: {
      target: targetOption,
      project: parsedProject.data,
      projectId: option(args, "--project-id"),
      options: { assetMode: "cdn" },
    } });
    if (result.error) throw new Error(`Could not queue export (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "exports" && command === "status") {
    const id = option(args, "--id");
    if (!id) throw new Error("Provide --id <export-id>.");
    const result = await getV1ExportsByExportId({ client, path: { exportId: id } });
    if (result.error) throw new Error(`Could not get export status (HTTP ${result.response?.status ?? "network error"}).`);
    print(result.data);
    return;
  }
  if (group === "exports" && command === "download") {
    const id = option(args, "--id");
    if (!id) throw new Error("Provide --id <export-id>.");
    const result = await getV1ExportsByExportIdDownload({ client, path: { exportId: id } });
    if (result.error) throw new Error(`Could not retrieve export download URL (HTTP ${result.response?.status ?? "network error"}).`);
    const response = await fetch(result.data.url);
    if (!response.ok) throw new Error(`Could not download export (HTTP ${response.status}).`);
    const outputPath = resolve(option(args, "--out") ?? `${id}.zip`);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, Buffer.from(await response.arrayBuffer()));
    stdout.write(`Downloaded export to ${outputPath}\n`);
    return;
  }
  throw new Error(`Unknown command.\n\n${help}`);
}

run(process.argv.slice(2)).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected CLI error.";
  console.error(message);
  process.exitCode = 1;
});
