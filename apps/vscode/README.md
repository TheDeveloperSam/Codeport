# Codeport for Visual Studio Code

The extension is a thin client for Codeport's API. It can configure an API key, list available generators, inspect a public website, and validate a Universal IR JSON file. Conversion and validation run through the shared API.

Set `codeport.apiUrl` to the API base URL. Configure the API key with **Codeport: Configure API Key**; VS Code stores it through `SecretStorage` rather than workspace settings.

Build locally with `npm run build`. Packaging is a separate step; publishing is not part of this project setup.
