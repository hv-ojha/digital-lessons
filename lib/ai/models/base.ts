export interface GenerationConfig {
  temperature?: number;
}

export interface GenerationRequest {
  prompt: string;
  systemPrompt: string;
  config: GenerationConfig;
}

export interface GenerationResponse {
  text: string;
  model: string;
  tokensUsed: { input: number; output: number; cached: number };
  /** The provider stopped before the answer was complete. */
  truncated: boolean;
  /** The provider's safety filter refused. Asking again would not help. */
  blocked?: boolean;
}

export abstract class AIModelProvider {
  constructor(
    protected readonly apiKey: string,
    protected readonly modelName: string,
  ) {
    if (!apiKey) {
      throw new Error('API key is required for AI model provider');
    }
  }

  abstract generateText(request: GenerationRequest): Promise<GenerationResponse>;

  getModelName(): string {
    return this.modelName;
  }
}

export interface ModelConfig {
  provider: 'gemini' | 'openai';
  modelName: string;
  apiKey: string;
}
