import { encodingForModel, getEncoding } from 'js-tiktoken';

let defaultEncoder: ReturnType<typeof getEncoding> | null = null;

function getEncoder() {
  if (!defaultEncoder) {
    try {
      defaultEncoder = getEncoding('cl100k_base');
    } catch {
      defaultEncoder = null;
    }
  }
  return defaultEncoder;
}

/**
 * Counts or accurately estimates the token count of a given text string.
 */
export function countTokens(text: string, modelName?: string): number {
  if (!text) return 0;
  
  try {
    const encoder = getEncoder();
    if (encoder) {
      return encoder.encode(text).length;
    }
  } catch {
    // fallback below
  }

  // Fallback: rule of thumb 1 token ≈ 4 characters for English / code
  return Math.ceil(text.length / 3.8);
}

/**
 * Calculates estimated cost based on standard model rates (fallback if provider doesn't report cost).
 */
export function estimateCost(modelId: string, promptTokens: number, completionTokens: number): number {
  const lower = modelId.toLowerCase();
  
  // Default pricing per 1M tokens in USD
  let promptRate = 0.50; // $0.50 / 1M
  let completionRate = 1.50; // $1.50 / 1M

  if (lower.includes('gpt-4o-mini') || lower.includes('flash') || lower.includes('haiku')) {
    promptRate = 0.15;
    completionRate = 0.60;
  } else if (lower.includes('gpt-4o') || lower.includes('sonnet') || lower.includes('pro')) {
    promptRate = 2.50;
    completionRate = 10.00;
  } else if (lower.includes('opus') || lower.includes('o1')) {
    promptRate = 15.00;
    completionRate = 60.00;
  }

  const cost = (promptTokens / 1_000_000) * promptRate + (completionTokens / 1_000_000) * completionRate;
  return parseFloat(cost.toFixed(6));
}
