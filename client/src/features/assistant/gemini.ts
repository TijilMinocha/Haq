const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Suggestions, not a whitelist: the ID is free text because Google adds and retires models.
 * Add or type any model the API key can reach in AI Studio. */
export const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
] as const;

export type AssistantErrorCode =
  | 'missing_key'
  | 'bad_key'
  | 'bad_model'
  | 'quota'
  | 'network'
  | 'blocked'
  | 'unknown';

export class AssistantError extends Error {
  readonly code: AssistantErrorCode;

  constructor(code: AssistantErrorCode, message: string) {
    super(message);
    this.name = 'AssistantError';
    this.code = code;
  }
}

export interface FunctionCall {
  name: string;
  args: Record<string, unknown>;
}

export interface GeminiPart {
  text?: string;
  functionCall?: FunctionCall;
  functionResponse?: { name: string; response: Record<string, unknown> };
}

export interface GeminiTurn {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: 'OBJECT';
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

interface GeminiPayload {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; status?: string; message?: string };
}

export interface GenerateInput {
  apiKey: string;
  model: string;
  systemInstruction: string;
  contents: GeminiTurn[];
  tools: ToolDeclaration[];
}

function generationConfig(model: string): Record<string, unknown> {
  const config: Record<string, unknown> = { temperature: 0.6, maxOutputTokens: 600 };
  // A spoken answer is two sentences; thinking only adds 10-20s of latency per turn.
  if (/^gemini-(2\.5|3)/.test(model)) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }
  return config;
}

/** Keeps the most recent turns without slicing in the middle of a functionCall/Response pair. */
export function trimHistory(turns: GeminiTurn[], maxTurns = 12): GeminiTurn[] {
  if (turns.length <= maxTurns) return turns;
  let start = turns.length - maxTurns;
  while (start < turns.length) {
    const turn = turns[start];
    const isPlainUserTurn =
      turn?.role === 'user' && turn.parts.every((part) => part.functionResponse === undefined);
    if (isPlainUserTurn) return turns.slice(start);
    start += 1;
  }
  return turns.slice(-2);
}

export function errorFromResponse(status: number, payload: GeminiPayload): AssistantError {
  const detail = payload.error?.message ?? `HTTP ${status}`;
  const keyProblem = /api[ _]?key|permission|credential/i.test(detail);
  if (status === 429) {
    return new AssistantError('quota', 'Free-tier limit reached. Wait a minute and retry.');
  }
  if (status === 401 || status === 403) return new AssistantError('bad_key', detail);
  // A retired or mistyped model ID is a 404; say so instead of blaming the key.
  if (status === 404) return new AssistantError('bad_model', detail);
  if (status === 400) {
    return new AssistantError(keyProblem ? 'bad_key' : 'unknown', detail);
  }
  return new AssistantError('network', detail);
}

function logGeminiDev(entry: {
  model: string;
  status: number | string;
  durationMs: number;
  turns: number;
  calls?: string[];
  text?: string;
  error?: string;
}): void {
  if (!import.meta.env.DEV) return;
  console.info('[Gemini]', entry);
  if (typeof fetch === 'function') {
    fetch('/__dev/gemini-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
  }
}

/** One model call. Returns the raw parts, which may hold text, tool calls, or both. */
export async function generate(input: GenerateInput): Promise<GeminiPart[]> {
  if (!input.apiKey) throw new AssistantError('missing_key', 'No Gemini API key set.');

  const url = `${ENDPOINT}/${encodeURIComponent(input.model)}:generateContent`;
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': input.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: input.systemInstruction }] },
        contents: input.contents,
        tools: [{ functionDeclarations: input.tools }],
        generationConfig: generationConfig(input.model),
      }),
    });
  } catch {
    logGeminiDev({
      model: input.model,
      status: 'NETWORK_ERROR',
      durationMs: Date.now() - startedAt,
      turns: input.contents.length,
      error: 'Could not reach Gemini',
    });
    throw new AssistantError('network', 'Could not reach Gemini. Check the connection.');
  }

  const durationMs = Date.now() - startedAt;
  const payload = (await response.json().catch(() => ({}))) as GeminiPayload;
  if (!response.ok) {
    const err = errorFromResponse(response.status, payload);
    logGeminiDev({
      model: input.model,
      status: response.status,
      durationMs,
      turns: input.contents.length,
      error: err.message,
    });
    throw err;
  }
  if (payload.promptFeedback?.blockReason) {
    logGeminiDev({
      model: input.model,
      status: response.status,
      durationMs,
      turns: input.contents.length,
      error: `Blocked: ${payload.promptFeedback.blockReason}`,
    });
    throw new AssistantError('blocked', 'Gemini blocked this request.');
  }

  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  if (parts.length === 0) {
    logGeminiDev({
      model: input.model,
      status: response.status,
      durationMs,
      turns: input.contents.length,
      error: 'Empty answer',
    });
    throw new AssistantError('unknown', 'Gemini returned an empty answer.');
  }

  logGeminiDev({
    model: input.model,
    status: response.status,
    durationMs,
    turns: input.contents.length,
    calls: callsOf(parts).map((c) => c.name),
    text: textOf(parts),
  });
  return parts;
}

export function textOf(parts: GeminiPart[]): string {
  return parts
    .map((part) => part.text ?? '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function callsOf(parts: GeminiPart[]): FunctionCall[] {
  return parts
    .filter((part): part is GeminiPart & { functionCall: FunctionCall } =>
      part.functionCall !== undefined,
    )
    .map((part) => ({ name: part.functionCall.name, args: part.functionCall.args ?? {} }));
}
