/**
 * Optional AI client for the native Gemini REST API (via Vite `/gemini` proxy)
 * or any OpenAI-compatible `/v1` gateway (`/llm/v1`).
 *
 * Authentication for Gemini (`x-goog-api-key`) is injected server-side by the
 * Vite dev proxy from `GEMINI_API_KEY` in `.env.local` — never put an API key
 * in `VITE_*` env vars or frontend code.
 *
 * Rules for the optional AI track (see docs/AI.md):
 *   1. read only non-secret config in frontend code; keep keys server-side;
 *   2. always keep a non-AI fallback;
 *   3. never await a model call inside the game loop.
 */

const DEFAULT_BASE_URL = '/gemini/v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 25_000;

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AskOptions {
  /** Extra system instructions prepended to the prompt. */
  system?: string;
  temperature?: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string } }>;
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

function env(key: string): string | undefined {
  const value: unknown = import.meta.env?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function isGeminiBaseUrl(baseUrl: string): boolean {
  const normalized = baseUrl.toLowerCase();
  return (
    (normalized.includes('/gemini') || normalized.includes('generativelanguage.googleapis.com')) &&
    !normalized.includes('/openai')
  );
}

export function aiConfig(): AiConfig {
  return {
    baseUrl: env('VITE_AI_BASE_URL') ?? DEFAULT_BASE_URL,
    apiKey: '',
    model: env('VITE_AI_MODEL') ?? DEFAULT_MODEL,
  };
}

/**
 * Ask the configured AI endpoint for plain text. Returns `null` for every
 * failure (offline, CORS, timeout, bad status, empty reply) so callers can
 * fall back silently.
 */
export async function ask(prompt: string, options: AskOptions = {}): Promise<string | null> {
  const { baseUrl, apiKey, model } = aiConfig();
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    if (isGeminiBaseUrl(normalizedBase)) {
      const payload: {
        systemInstruction?: { parts: Array<{ text: string }> };
        contents: Array<{ role: 'user'; parts: Array<{ text: string }> }>;
        generationConfig: { temperature: number };
      } = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.7,
        },
      };
      if (options.system) {
        payload.systemInstruction = { parts: [{ text: options.system }] };
      }

      const response = await fetch(
        `${normalizedBase}/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        },
      );

      if (!response.ok) return null;

      const data = (await response.json()) as GeminiGenerateContentResponse;
      const parts = data.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return null;

      const text = parts
        .map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim();
      return text !== '' ? text : null;
    }

    const messages: ChatMessage[] = [];
    if (options.system) messages.push({ role: 'system', content: options.system });
    messages.push({ role: 'user', content: prompt });

    const response = await fetch(`${normalizedBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.7,
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;

    const data = (await response.json()) as ChatCompletion;
    const text = data.choices?.[0]?.message?.content;
    return typeof text === 'string' && text.trim() !== '' ? text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Ask for JSON and validate it before returning. A bad or unexpected shape
 * yields `null`, never a crash and never an unvalidated object.
 */
export async function askJson<T>(
  prompt: string,
  guard: (value: unknown) => value is T,
  options: AskOptions = {},
): Promise<T | null> {
  const system = [options.system, 'Reply with valid JSON only. No markdown fences, no commentary.']
    .filter(Boolean)
    .join('\n');

  const text = await ask(prompt, { ...options, system });
  if (!text) return null;

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const value: unknown = JSON.parse(cleaned);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
}

/** Dialogue helper: turn a plain-text reply into short, non-empty lines. */
export async function askLines(prompt: string, options: AskOptions = {}): Promise<string[] | null> {
  const text = await ask(prompt, options);
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, '').trim())
    .filter(Boolean);

  return lines.length > 0 ? lines : null;
}
