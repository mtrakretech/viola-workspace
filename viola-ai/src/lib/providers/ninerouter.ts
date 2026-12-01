import { prisma } from '@/lib/prisma';
import { decryptSecret } from '@/lib/crypto';

export interface ModelInfo {
  id: string;
  object?: string;
  created?: number;
  owned_by?: string;
  context_length?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface CompletionOptions {
  model: string;
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  tool_choice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
}

export interface RouterEndpoint { baseUrl: string; apiKey: string }

export async function getNineRouterConfigs(): Promise<RouterEndpoint[]> {
  let baseUrl = process.env.NINEROUTER_BASE_URL || 'https://9router.mtrsoft.work/v1';
  let apiKey = process.env.NINEROUTER_API_KEY || '';

  try {
    const [dbUrl, dbKey, endpoints] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: 'NINEROUTER_BASE_URL' } }),
      prisma.systemSetting.findUnique({ where: { key: 'NINEROUTER_API_KEY' } }),
      prisma.systemSetting.findUnique({ where: { key: 'NINEROUTER_ENDPOINTS' } }),
    ]);
    if (endpoints?.value) {
      const parsed = JSON.parse(endpoints.value) as { baseUrl: string; apiKey: string }[];
      const configured = parsed.map((endpoint) => ({ baseUrl: endpoint.baseUrl.replace(/\/+$/, ''), apiKey: decryptSecret(endpoint.apiKey) || '' })).filter((endpoint) => endpoint.apiKey);
      if (configured.length) return configured;
    }

    if (dbUrl?.value) baseUrl = dbUrl.value;
    if (dbKey?.value) {
      const decrypted = decryptSecret(dbKey.value) || dbKey.value;
      if (decrypted && decrypted.startsWith('sk-')) {
        apiKey = decrypted;
      }
    }
  } catch (err) {
    // Database might not be initialized yet
  }

  // Ensure trailing slash removed
  baseUrl = baseUrl.replace(/\/+$/, '');
  return [{ baseUrl, apiKey }];
}

export async function getNineRouterConfig(): Promise<RouterEndpoint> {
  return (await getNineRouterConfigs())[0];
}

/**
 * Fetches the list of available models from 9router /v1/models
 */
let modelCatalogCache: { key: string; expires: number; models: ModelInfo[] } | undefined;

export async function listNineRouterModels(refresh = false): Promise<ModelInfo[]> {
  const endpoints = await getNineRouterConfigs();
  const configured = endpoints.filter(endpoint => endpoint.apiKey);
  const key = JSON.stringify(configured);
  if (!refresh && modelCatalogCache?.key === key && modelCatalogCache.expires > Date.now()) return modelCatalogCache.models;
  const results = await Promise.allSettled(configured.map(async ({ baseUrl, apiKey }) => {
    const response = await fetch(`${baseUrl}/models`, {
      method: 'GET', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Provider returned HTTP ${response.status}`);
    const data = await response.json();
    const models = Array.isArray(data) ? data : data.data;
    if (!Array.isArray(models)) throw new Error('Invalid provider model list');
    return models.filter((model: unknown): model is ModelInfo => !!model && typeof model === 'object' && typeof (model as ModelInfo).id === 'string' && !!(model as ModelInfo).id.trim());
  }));
  const successful = results.filter((result): result is PromiseFulfilledResult<ModelInfo[]> => result.status === 'fulfilled');
  if (!successful.length) throw new Error('No configured 9router endpoint could list models. Check provider settings and connectivity.');
  if (successful.length !== configured.length) throw new Error('Some configured 9router endpoints could not be reached. No models were synced; check provider connectivity and retry.');
  const merged = new Map<string, ModelInfo>();
  for (const result of successful) for (const model of result.value) merged.set(model.id.trim(), model);
  const models = [...merged.values()];
  modelCatalogCache = { key, expires: Date.now() + 60000, models };
  return models;
}

/**
 * Executes a streaming or non-streaming chat completion request against 9router
 */
export async function createNineRouterChatCompletion(options: CompletionOptions, signal?: AbortSignal): Promise<Response> {
  const endpoints = await getNineRouterConfigs();

  const payload: Record<string, any> = {
    model: options.model,
    messages: options.messages,
    stream: options.stream ?? true,
  };

  if (options.tools && options.tools.length > 0) {
    payload.tools = options.tools;
    payload.tool_choice = options.tool_choice || 'auto';
  }

  if (options.temperature !== undefined) {
    payload.temperature = options.temperature;
  }

  if (options.max_tokens !== undefined) {
    payload.max_tokens = options.max_tokens;
  }

  let lastResponse: Response | undefined;
  let lastError: unknown;
  for (const { baseUrl, apiKey } of endpoints) {
    if (!apiKey) continue;
    try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: signal || AbortSignal.timeout(90_000),
    });
    if (response.ok || response.status < 500) return response;
    lastResponse = response;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }
  if (lastResponse) return lastResponse;
  throw new Error('No configured 9router endpoint is available.', { cause: lastError });
}
