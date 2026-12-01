import * as vscode from "vscode";
import { createCodeportClient, getV1Generators, postV1SourcesInspect, postV1Validation } from "@codeport/sdk";

const apiKeySecret = "codeport.apiKey";

async function client(context: vscode.ExtensionContext) {
  const baseUrl = vscode.workspace.getConfiguration("codeport").get<string>("apiUrl", "http://localhost:4000");
  return createCodeportClient({ baseUrl, apiKey: await context.secrets.get(apiKeySecret) });
}

async function openJsonDocument(value: unknown) {
  const document = await vscode.workspace.openTextDocument({ language: "json", content: `${JSON.stringify(value, null, 2)}\n` });
  await vscode.window.showTextDocument(document, { preview: false });
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand("codeport.configureApiKey", async () => {
      const key = await vscode.window.showInputBox({ title: "Codeport API key", prompt: "Stored in VS Code SecretStorage on this device.", password: true, ignoreFocusOut: true });
      if (key === undefined) return;
      if (!key.trim()) {
        await context.secrets.delete(apiKeySecret);
        void vscode.window.showInformationMessage("Codeport API key removed.");
        return;
      }
      await context.secrets.store(apiKeySecret, key.trim());
      void vscode.window.showInformationMessage("Codeport API key saved securely.");
    }),
    vscode.commands.registerCommand("codeport.listGenerators", async () => {
      const result = await getV1Generators({ client: await client(context) });
      if (result.error || !result.data) {
        void vscode.window.showErrorMessage(`Could not load Codeport generators (HTTP ${result.response?.status ?? "network error"}).`);
        return;
      }
      const selected = await vscode.window.showQuickPick(result.data.generators.map((generator) => ({ label: generator.target, description: generator.delivery, detail: `Asset modes: ${generator.assetModes.join(", ")}` })), { title: "Available Codeport generators" });
      if (selected) void vscode.window.showInformationMessage(`${selected.label} is available through the Codeport API.`);
    }),
    vscode.commands.registerCommand("codeport.inspectSource", async () => {
      const url = await vscode.window.showInputBox({ title: "Inspect a public website", prompt: "Use an absolute public HTTP or HTTPS URL.", placeHolder: "https://example.com" });
      if (!url) return;
      const result = await postV1SourcesInspect({ client: await client(context), body: { url } });
      if (result.error || !result.data) {
        void vscode.window.showErrorMessage(`Source inspection failed (HTTP ${result.response?.status ?? "network error"}).`);
        return;
      }
      await openJsonDocument(result.data);
    }),
    vscode.commands.registerCommand("codeport.validateProject", async () => {
      const [file] = await vscode.window.showOpenDialog({ canSelectMany: false, openLabel: "Validate Universal IR", filters: { "JSON project": ["json"] } }) ?? [];
      if (!file) return;
      let project: unknown;
      try { project = JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(file))); }
      catch { void vscode.window.showErrorMessage("The selected file is not valid JSON."); return; }
      const result = await postV1Validation({ client: await client(context), body: { project } });
      if (result.error || !result.data) {
        void vscode.window.showErrorMessage(`Project validation failed (HTTP ${result.response?.status ?? "network error"}).`);
        return;
      }
      await openJsonDocument(result.data);
    }),
  );
}

export function deactivate() {}
