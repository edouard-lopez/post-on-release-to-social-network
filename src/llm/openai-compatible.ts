import type { Prompt } from '../prompt.ts';
import { type LlmSettings, requireSetting } from './settings.ts';

const TIMEOUT_MS = 60_000;

interface ChatCompletion {
  choices?: { message?: { content?: string | null } }[];
}

export const askOpenAiCompatible = async (
  { instructions, notes }: Prompt,
  { apiKey, model, baseUrl }: LlmSettings,
  fetch: typeof globalThis.fetch,
): Promise<string> => {
  requireSetting(model, 'llm-model', 'openai-compatible');
  requireSetting(baseUrl, 'llm-base-url', 'openai-compatible');

  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(apiKey && { authorization: `Bearer ${apiKey}` }),
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: notes },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`LLM answered ${response.status}: ${body.slice(0, 200)}`);
  return (JSON.parse(body) as ChatCompletion).choices?.[0]?.message?.content ?? '';
};
