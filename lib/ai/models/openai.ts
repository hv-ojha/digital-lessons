import OpenAI from 'openai';
import { AIModelProvider, GenerationRequest, GenerationResponse } from './base';

export class OpenAIModelProvider extends AIModelProvider {
  private client?: OpenAI;

  async generateText({ prompt, systemPrompt, config }: GenerationRequest): Promise<GenerationResponse> {
    this.client ??= new OpenAI({ apiKey: this.apiKey });
    const { choices, usage } = await this.client.chat.completions.create({
      model: this.modelName,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature: config.temperature,
    });

    return {
      text: choices[0]?.message.content?.trim() ?? '',
      model: this.modelName,
      tokensUsed: {
        input: usage?.prompt_tokens ?? 0,
        output: usage?.completion_tokens ?? 0,
        cached: usage?.prompt_tokens_details?.cached_tokens ?? 0,
      },
      truncated: choices[0]?.finish_reason === 'length',
    };
  }
}
