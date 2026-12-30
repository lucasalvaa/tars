const { createChatModel } = require("./llmFactory");

const CONFIGURATION_KEY = "tarsConfiguration";
const API_KEY_SECRET = "tarsApiKey";
const OLLAMA_BASE_URL = "http://localhost:11434";
const SUPPORTED_PROVIDERS = new Set(["openai", "anthropic", "google", "ollama"]);

function validateConfiguration(value, { requireApiKey = true } = {}) {
    if (!value || typeof value !== "object") {
        throw new Error("Provide a provider and model.");
    }

    const { provider } = value;
    const model = typeof value.model === "string" ? value.model.trim() : "";
    const apiKey = typeof value.apiKey === "string" ? value.apiKey.trim() : "";

    if (!SUPPORTED_PROVIDERS.has(provider)) {
        throw new Error("Select a supported provider.");
    }
    if (!model) {
        throw new Error("Enter a model name.");
    }
    if (provider !== "ollama" && requireApiKey && !apiKey) {
        throw new Error(`An API key is required for ${provider}.`);
    }

    return {
        provider,
        model,
        apiKey: provider === "ollama" || !apiKey ? undefined : apiKey
    };
}

function getStoredProvider(stored) {
    if (stored.provider !== undefined) {
        if (SUPPORTED_PROVIDERS.has(stored.provider)) {
            return stored.provider;
        }
        throw new Error(`Unsupported saved provider: ${stored.provider}`);
    }
    if (SUPPORTED_PROVIDERS.has(stored.llmType)) {
        return stored.llmType;
    }
    if (stored.llmType === "api" || stored.llmType === undefined) {
        return "openai";
    }
    throw new Error(`Unsupported saved provider: ${stored.llmType}`);
}

async function getSavedConfiguration(context) {
    const stored = context.globalState.get(CONFIGURATION_KEY);
    if (!stored || typeof stored !== "object") {
        return undefined;
    }

    let apiKey = await context.secrets.get(API_KEY_SECRET);
    if (!apiKey && typeof stored.apiKey === "string" && stored.apiKey.trim()) {
        apiKey = stored.apiKey.trim();
        await context.secrets.store(API_KEY_SECRET, apiKey);
    }

    const config = validateConfiguration({
        provider: getStoredProvider(stored),
        model: stored.model || stored.llmName,
        apiKey
    }, { requireApiKey: false });

    if (Object.prototype.hasOwnProperty.call(stored, "apiKey") ||
        Object.prototype.hasOwnProperty.call(stored, "llmName") ||
        Object.prototype.hasOwnProperty.call(stored, "llmType")) {
        await context.globalState.update(CONFIGURATION_KEY, {
            provider: config.provider,
            model: config.model
        });
    }

    if (config.provider !== "ollama" && !config.apiKey) {
        return undefined;
    }

    return config;
}

async function saveConfiguration(context, value) {
    const config = validateConfiguration(value);
    if (config.apiKey) {
        await context.secrets.store(API_KEY_SECRET, config.apiKey);
    } else {
        await context.secrets.delete(API_KEY_SECRET);
    }

    await context.globalState.update(CONFIGURATION_KEY, {
        provider: config.provider,
        model: config.model
    });
    return config;
}

async function checkOllamaAvailability(fetchImpl) {
    let response;
    try {
        response = await fetchImpl(OLLAMA_BASE_URL);
    } catch (error) {
        throw new Error(`Unable to connect to Ollama at ${OLLAMA_BASE_URL}: ${error.message}`);
    }

    if (!response.ok) {
        throw new Error(`Ollama is unavailable at ${OLLAMA_BASE_URL} (HTTP ${response.status}).`);
    }
}

async function getInstalledModels(fetchImpl) {
    const response = await fetchImpl(`${OLLAMA_BASE_URL}/api/tags`);
    if (!response.ok) {
        throw new Error(`Unable to list Ollama models (HTTP ${response.status}).`);
    }

    const data = await response.json();
    if (!Array.isArray(data.models) || data.models.some(model => !model || typeof model.name !== "string")) {
        throw new Error("Ollama returned an invalid model list.");
    }
    return data.models;
}

function modelNamesMatch(installedName, requestedName) {
    const canonicalName = name => name.includes(":") ? name : `${name}:latest`;
    return canonicalName(installedName) === canonicalName(requestedName);
}

async function pullModel(modelName, fetchImpl) {
    const response = await fetchImpl(`${OLLAMA_BASE_URL}/api/pull`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: modelName, stream: false })
    });

    if (!response.ok) {
        const details = await response.text();
        throw new Error(`Unable to download Ollama model "${modelName}" (HTTP ${response.status}): ${details}`);
    }

    const result = await response.json();
    if (result.error) {
        throw new Error(`Unable to download Ollama model "${modelName}": ${result.error}`);
    }
}

async function verifyConfiguration(value, {
    confirmOllamaPull = async () => false,
    fetchImpl = globalThis.fetch,
    modelFactory = createChatModel
} = {}) {
    const config = validateConfiguration(value);

    if (config.provider === "ollama") {
        await checkOllamaAvailability(fetchImpl);
        const installedModels = await getInstalledModels(fetchImpl);

        if (!installedModels.some(model => modelNamesMatch(model.name, config.model))) {
            if (!await confirmOllamaPull(config.model)) {
                return undefined;
            }
            await pullModel(config.model, fetchImpl);
            const refreshedModels = await getInstalledModels(fetchImpl);
            if (!refreshedModels.some(model => modelNamesMatch(model.name, config.model))) {
                throw new Error(`Ollama did not install the requested model "${config.model}".`);
            }
        }
        return config;
    }

    try {
        const model = modelFactory({ ...config, maxTokens: 16 });
        await model.invoke("Reply only with OK.");
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const safeMessage = config.apiKey
            ? message.split(config.apiKey).join("[redacted]")
            : message;
        throw new Error(`Could not verify the ${config.provider} model: ${safeMessage}`);
    }

    return config;
}

module.exports = {
    validateConfiguration,
    getSavedConfiguration,
    saveConfiguration,
    verifyConfiguration,
    modelNamesMatch
};
