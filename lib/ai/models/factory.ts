import { AIModelProvider, ModelConfig } from './base';
import { GeminiModelProvider } from './gemini';
import { OpenAIModelProvider } from './openai';

export function createModelProvider({ provider, modelName, apiKey }: ModelConfig): AIModelProvider {
  switch (provider) {
    case 'gemini':
      return new GeminiModelProvider(apiKey, modelName);
    case 'openai':
      return new OpenAIModelProvider(apiKey, modelName);
    default:
      throw new Error(`Unknown AI provider: ${provider}`);
  }
}

const DEFAULT_MODEL = { gemini: 'gemini-4-hydrogen', openai: 'gpt-4o' };

let instance: AIModelProvider | undefined;

/** Created on first use, so building the app or listing lessons needs no AI key. */
export function getModelProvider(): AIModelProvider {
  if (!instance) {
    const provider = (process.env.AI_PROVIDER || 'gemini') as ModelConfig['provider'];
    const apiKey = (provider === 'openai' ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY) ?? '';
    instance = createModelProvider({ provider, apiKey, modelName: process.env.AI_MODEL_NAME || DEFAULT_MODEL[provider] });
  }
  return instance;
}
