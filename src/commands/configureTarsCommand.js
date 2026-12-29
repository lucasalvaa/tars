const vscode = require("vscode");
const {
    getSavedConfiguration,
    saveConfiguration,
    verifyConfiguration
} = require("../agent/configuration");

/**
 * Shows the provider configuration webview and resolves after a successful save or cancellation.
 * @param {vscode.ExtensionContext} context
 * @returns {Promise<boolean>}
 */
async function configureTars(context) {
    let savedConfig = await getSavedConfiguration(context);
    const panel = vscode.window.createWebviewPanel(
        "configuration",
        "TARS Configuration",
        vscode.ViewColumn.One,
        { enableScripts: true }
    );

    const icons = {
        openai: panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, "media", "icons", "openai.svg")),
        anthropic: panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, "media", "icons", "anthropic.svg")),
        google: panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, "media", "icons", "google.svg")),
        ollama: panel.webview.asWebviewUri(vscode.Uri.joinPath(context.extensionUri, "media", "icons", "ollama.svg"))
    };
    panel.webview.html = viewPanel(savedConfig, icons);

    return new Promise(resolve => {
        let finished = false;
        let disposed = false;
        let saving = false;

        const finish = result => {
            if (finished) return;
            finished = true;
            resolve(result);
        };

        const messageListener = panel.webview.onDidReceiveMessage(async message => {
            if (message.type !== "saveConfiguration" || saving) {
                return;
            }

            saving = true;
            panel.webview.postMessage({ type: "saveResult", state: "checking" });

            try {
                const submitted = message.value;
                if (!submitted.apiKey && savedConfig?.provider === submitted.provider) {
                    submitted.apiKey = savedConfig.apiKey;
                }

                const verifiedConfig = await verifyConfiguration(submitted, {
                    confirmOllamaPull: async model => {
                        const answer = await vscode.window.showWarningMessage(
                            `The Ollama model "${model}" is not installed. Download it now?`,
                            { modal: true },
                            "Download model"
                        );
                        return answer === "Download model";
                    }
                });

                if (disposed) return;
                if (!verifiedConfig) {
                    panel.webview.postMessage({
                        type: "saveResult",
                        state: "error",
                        message: "Configuration was not saved."
                    });
                    return;
                }

                await saveConfiguration(context, verifiedConfig);
                savedConfig = verifiedConfig;
                vscode.window.showInformationMessage("TARS configuration saved.");
                panel.webview.postMessage({ type: "saveResult", state: "success" });
                finish(true);
            } catch (error) {
                if (!disposed) {
                    panel.webview.postMessage({
                        type: "saveResult",
                        state: "error",
                        message: error instanceof Error ? error.message : String(error)
                    });
                }
            } finally {
                saving = false;
            }
        });

        panel.onDidDispose(() => {
            disposed = true;
            messageListener.dispose();
            finish(false);
        });
    });
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function viewPanel(savedConfig, icons) {
    const initialProvider = savedConfig?.provider || "openai";
    const model = escapeHtml(savedConfig?.model || "");
    const hasExistingKey = Boolean(savedConfig?.apiKey);

    return `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>TARS Configuration</title>
        <style>
            :root { color-scheme: dark; }
            body {
                font-family: var(--vscode-font-family, sans-serif);
                padding: 24px;
                color: var(--vscode-foreground, #fff);
                background: var(--vscode-editor-background, #1e1e1e);
            }
            .container { max-width: 520px; margin: auto; }
            h2 { color: var(--vscode-textLink-foreground, #4fc3f7); }
            .description, .hint {
                margin-top: 6px;
                color: var(--vscode-descriptionForeground, #bbb);
                font-size: 12px;
                line-height: 1.5;
            }
            .provider-list {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 8px;
                margin-top: 10px;
            }
            .provider-card {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 11px;
                border: 1px solid var(--vscode-input-border, #555);
                border-radius: 6px;
                cursor: pointer;
                background: var(--vscode-input-background, #2d2d2d);
            }
            .provider-card:has(input:checked) {
                outline: 1px solid var(--vscode-focusBorder, #007acc);
                border-color: var(--vscode-focusBorder, #007acc);
            }
            .provider-card input { width: auto; margin: 0; }
            .provider-mark {
                display: inline-flex;
                width: 28px;
                height: 28px;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                font-weight: 700;
                color: #fff;
                flex: 0 0 28px;
            }
            .openai-mark { background: #10a37f; }
            .anthropic-mark { background: #c9774d; }
            .google-mark { background: #4285f4; }
            .ollama-mark { background: #6b7280; }
            label.field-label {
                display: block;
                margin-top: 18px;
                margin-bottom: 6px;
                font-weight: 600;
            }
            input[type="text"], input[type="password"] {
                width: 100%;
                padding: 10px;
                box-sizing: border-box;
                border-radius: 6px;
                border: 1px solid var(--vscode-input-border, #555);
                color: var(--vscode-input-foreground, #fff);
                background: var(--vscode-input-background, #2d2d2d);
            }
            button {
                width: 100%;
                margin-top: 22px;
                padding: 11px;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                color: var(--vscode-button-foreground, #fff);
                background: var(--vscode-button-background, #007acc);
            }
            button:hover { background: var(--vscode-button-hoverBackground, #005fa3); }
            button:disabled { opacity: 0.65; cursor: progress; }
            #status { min-height: 20px; margin-top: 12px; }
            #status[data-state="error"] { color: var(--vscode-errorForeground, #f48771); }
            #status[data-state="success"] { color: var(--vscode-testing-iconPassed, #73c991); }
            [hidden] { display: none !important; }
        </style>
    </head>
    <body>
        <main class="container">
            <h2>TARS model configuration</h2>
                <div class="field-label" id="providerLabel">Provider</div>
                <div class="provider-list" role="radiogroup" aria-labelledby="providerLabel">
                    <label class="provider-card">
                        <input type="radio" name="provider" value="openai" ${initialProvider === "openai" ? "checked" : ""}>
                        <span class="provider-mark openai-mark" aria-hidden="true">
                            <img src="${icons.openai}" width="18" height="18" alt="">
                        </span> OpenAI
                    </label>
                
                    <label class="provider-card">
                        <input type="radio" name="provider" value="anthropic" ${initialProvider === "anthropic" ? "checked" : ""}>
                        <span class="provider-mark anthropic-mark" aria-hidden="true">
                            <img src="${icons.anthropic}" width="18" height="18" alt="">
                        </span> Anthropic
                    </label>
                
                    <label class="provider-card">
                        <input type="radio" name="provider" value="google" ${initialProvider === "google" ? "checked" : ""}>
                        <span class="provider-mark google-mark" aria-hidden="true">
                            <img src="${icons.google}" width="18" height="18" alt="">
                        </span> Google
                    </label>

                    <label class="provider-card">
                        <input type="radio" name="provider" value="ollama" ${initialProvider === "ollama" ? "checked" : ""}>
                        <span class="provider-mark ollama-mark" aria-hidden="true">
                            <img src="${icons.ollama}" width="18" height="18" alt="">
                        </span> Ollama
                    </label>
                </div>


            <label class="field-label" for="model">Model ID</label>
            <input id="model" type="text" value="${model}" placeholder="Enter the exact model identifier" autocomplete="off">
            <div class="description">Enter the model identifier supported by the selected provider.</div>

            <section id="apiKeySection">
                <label class="field-label" for="apiKey">API key</label>
                <input id="apiKey" type="password" placeholder="Paste your provider API key" autocomplete="new-password">
                <div id="apiKeyHint" class="hint"></div>
            </section>
            <div class="hint">Cloud providers are checked with a short model request, which may incur a small usage charge.</div>
            <button id="saveButton" type="button" onclick="submitConfig()">Verify and save</button>
            <div id="status" role="status" aria-live="polite"></div>
        </main>

        <script>
            const vscode = acquireVsCodeApi();
            const initialProvider = "${initialProvider}";
            const hasExistingKey = ${hasExistingKey};
            const apiKeySection = document.getElementById("apiKeySection");
            const apiKeyInput = document.getElementById("apiKey");
            const apiKeyHint = document.getElementById("apiKeyHint");
            const saveButton = document.getElementById("saveButton");
            const status = document.getElementById("status");

            function selectedProvider() {
                return document.querySelector('input[name="provider"]:checked').value;
            }

            function updateProviderFields() {
                const provider = selectedProvider();
                apiKeySection.hidden = provider === "ollama";
                apiKeyInput.required = provider !== "ollama" &&
                    !(hasExistingKey && provider === initialProvider);
                apiKeyHint.textContent = hasExistingKey && provider === initialProvider
                    ? "Leave blank to keep the currently stored key."
                    : "Required for this provider.";
            }

            document.querySelectorAll('input[name="provider"]').forEach(input => {
                input.addEventListener("change", updateProviderFields);
            });
            updateProviderFields();

            function submitConfig() {
                const provider = selectedProvider();
                const model = document.getElementById("model").value.trim();
                const apiKey = apiKeyInput.value.trim();

                if (!model) {
                    status.dataset.state = "error";
                    status.textContent = "Enter a model name.";
                    return;
                }
                if (provider !== "ollama" && !apiKey &&
                    !(hasExistingKey && provider === initialProvider)) {
                    status.dataset.state = "error";
                    status.textContent = "Enter an API key for the selected provider.";
                    return;
                }

                saveButton.disabled = true;
                status.dataset.state = "";
                status.textContent = "Verifying configuration...";
                vscode.postMessage({
                    type: "saveConfiguration",
                    value: { provider, model, apiKey }
                });
            }

            window.addEventListener("message", event => {
                if (event.data.type !== "saveResult") return;
                if (event.data.state === "checking") {
                    status.dataset.state = "";
                    status.textContent = "Verifying configuration...";
                    return;
                }

                saveButton.disabled = false;
                if (event.data.state === "success") {
                    status.dataset.state = "success";
                    status.textContent = "Configuration saved.";
                } else {
                    status.dataset.state = "error";
                    status.textContent = event.data.message || "Configuration could not be saved.";
                }
            });
        </script>
    </body>
    </html>`;
}

async function flushConfiguration(context) {
    await context.globalState.update("tarsConfiguration", undefined);
    await context.secrets.delete("tarsApiKey");
    vscode.window.showInformationMessage("TARS configuration cleared");
}

async function showConfig(context) {
    const config = await getSavedConfiguration(context);
    if (!config) {
        vscode.window.showInformationMessage("No complete TARS configuration found");
        return;
    }

    const configString = [
        `- Provider: ${config.provider}`,
        `- Model: ${config.model}`,
        `- API key: ${config.apiKey ? "******" : "not set"}`
    ].join("\n");
    console.log(configString);
}

module.exports = {
    configureTars,
    flushConfiguration,
    showConfig
};
