const { ChatOpenAI } = require("@langchain/openai");
const { ChatAnthropic } = require("@langchain/anthropic");
const { ChatGoogle } = require("@langchain/google/node");
const { ChatOllama } = require("@langchain/ollama");

const TEMPERATURE = 0.1;
const MAX_TOKENS = 10000;
const MAX_RETRIES = 5;

const factories = {
    openai: ({ model, apiKey, maxTokens = MAX_TOKENS }) =>
        new ChatOpenAI({ model, apiKey, temperature: TEMPERATURE, maxTokens, maxRetries: MAX_RETRIES }),
    anthropic: ({ model, apiKey, maxTokens = MAX_TOKENS }) =>
        new ChatAnthropic({ model, apiKey, temperature: TEMPERATURE, maxTokens, maxRetries: MAX_RETRIES }),
    google: ({ model, apiKey, maxTokens = MAX_TOKENS }) =>
        new ChatGoogle({ model, apiKey, temperature: TEMPERATURE, maxOutputTokens: maxTokens, maxRetries: MAX_RETRIES }),
    ollama: ({ model }) =>
        new ChatOllama({ model, temperature: TEMPERATURE, maxRetries: MAX_RETRIES }),
};

/**
 * @param {{ provider: "openai"|"anthropic"|"google"|"ollama", model: string, apiKey?: string, maxTokens?: number }} config
 */
function createChatModel(config) {
    const factory = factories[config.provider];
    if (!factory) {
        throw new Error(`Provider non supportato: ${config.provider}`);
    }
    return factory(config);
}

module.exports = { createChatModel };