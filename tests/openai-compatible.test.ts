import { describe, expect, it, vi } from 'vitest';
import { askOpenAiCompatible } from '../src/llm/openai-compatible.ts';

const prompt = { instructions: 'Summarise', notes: 'Notes' };
const settings = { apiKey: 'llm-key', model: 'small', baseUrl: 'https://llm.example/v1/' };

const respondWith = (body: string, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(body, { status }));

describe('askOpenAiCompatible', () => {
  it('sends a chat completion without any tool and returns its text', async () => {
    const fetch = respondWith('{"choices":[{"message":{"content":"Faster prompt"}}]}');

    expect(await askOpenAiCompatible(prompt, settings, fetch)).toBe('Faster prompt');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('https://llm.example/v1/chat/completions');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer llm-key' });
    expect(JSON.parse(String(init?.body))).toEqual({
      model: 'small',
      messages: [
        { role: 'system', content: 'Summarise' },
        { role: 'user', content: 'Notes' },
      ],
    });
  });

  it('reports an HTTP failure with the start of its body', async () => {
    const fetch = respondWith('quota exceeded', 429);

    await expect(askOpenAiCompatible(prompt, settings, fetch)).rejects.toThrow(
      'LLM answered 429: quota exceeded',
    );
  });

  it('treats an answer without text as empty', async () => {
    expect(await askOpenAiCompatible(prompt, settings, respondWith('{"choices":[]}'))).toBe('');
  });

  it.each([
    ['llm-model', { ...settings, model: '' }],
    ['llm-base-url', { ...settings, baseUrl: '' }],
  ])('needs %s', async (input, incomplete) => {
    await expect(askOpenAiCompatible(prompt, incomplete, respondWith('{}'))).rejects.toThrow(
      `Input "${input}" is required with summary-provider: openai-compatible`,
    );
  });
});
