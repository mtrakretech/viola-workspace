import sharp from 'sharp';
import { getNineRouterConfigs, type ToolDefinition } from '@/lib/providers/ninerouter';
import { getUploadSettings, storeUpload, MAX_IMAGE_PIXELS } from '@/lib/uploads';
import { prisma } from '@/lib/prisma';

export const IMAGE_TOOL: ToolDefinition = {
  type: 'function',
  function: {
    name: 'image_generate',
    description: 'Create and display an image when the user asks to generate, draw, illustrate, design or render one. Use the user request and conversation context to write a detailed prompt. Call this tool directly without asking the user to switch modes.',
    parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] },
  },
};

export function selectImageModels(models: { id: string }[], configuredModel?: string): string[] {
  if (configuredModel) return [configuredModel];
  const preferred = ['cx/gpt-image-2', 'ag/gemini-3.1-flash-image', 'cf/@cf/black-forest-labs/flux-1-schnell'];
  const available = models.filter(model => typeof model.id === 'string' && !/img2img|inpaint/i.test(model.id));
  const ordered = [...preferred.filter(id => available.some(model => model.id === id)), ...available.map(model => model.id)];
  // Try one model per connected provider so an unavailable account can fall back to another service.
  const providers = new Set<string>();
  return ordered.filter(id => {
    const provider = id.split('/')[0];
    if (providers.has(provider)) return false;
    providers.add(provider);
    return true;
  });
}

const imageCatalogCache = new Map<string, { expires: number; models: string[] }>();

async function imageModels(baseUrl: string, apiKey: string, signal: AbortSignal) {
  if (process.env.VIOLA_IMAGE_MODEL) return [process.env.VIOLA_IMAGE_MODEL];
  const key = JSON.stringify([baseUrl, apiKey]);
  const cached = imageCatalogCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.models;
  const response = await fetch(baseUrl + '/models/image', {
    headers: { Authorization: 'Bearer ' + apiKey },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok) throw new Error('Image model catalogue returned HTTP ' + response.status + '.');
  const result = await response.json();
  const models = selectImageModels(Array.isArray(result.data) ? result.data : []);
  if (models.length) {
    if (imageCatalogCache.size >= 16) imageCatalogCache.clear();
    imageCatalogCache.set(key, { expires: Date.now() + 60000, models });
  }
  return models;
}

export async function generateImageFile(userId: string, prompt: string, signal: AbortSignal) {
  if (!prompt.trim() || prompt.length > 20000) throw new Error('Use an image prompt between 1 and 20000 characters.');
  const endpoints = await getNineRouterConfigs();
  let lastError = 'No configured image generation endpoint is available.';
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(240000)]);
  for (const endpoint of endpoints) {
    if (!endpoint.apiKey) continue;
    let models: string[];
    try {
      models = await imageModels(endpoint.baseUrl, endpoint.apiKey, requestSignal);
      if (!models.length) {
        lastError = 'The AI router has no available image models. Connect an image provider in the router.';
        continue;
      }
    } catch (error) {
      if (signal.aborted) throw error;
      if (!process.env.VIOLA_IMAGE_MODEL) {
        lastError = 'Could not load the image model catalog. Check the AI router connection.';
        continue;
      }
      models = [process.env.VIOLA_IMAGE_MODEL];
    }

    for (const model of models) {
      let image: Buffer;
      let imageMime: string;
      try {
        const response = await fetch(endpoint.baseUrl + '/images/generations?response_format=binary', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + endpoint.apiKey, 'Content-Type': 'application/json', Accept: 'image/*, application/json' },
          body: JSON.stringify({ model, prompt, n: 1, size: '1024x1024', response_format: 'b64_json' }),
          signal: requestSignal,
        });
        imageMime = response.headers.get('content-type')?.split(';')[0] || '';
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          lastError = result.error?.message || (typeof result.error === 'string' ? result.error : 'Image provider returned HTTP ' + response.status + '.');
          continue;
        }
        if (imageMime.startsWith('image/')) {
          image = Buffer.from(await response.arrayBuffer());
        } else {
          const result = await response.json();
          const item = result.data?.[0];
          if (typeof item?.b64_json === 'string') {
            image = Buffer.from(item.b64_json, 'base64');
            imageMime = 'image/png';
          } else if (typeof item?.url === 'string') {
            const imageResponse = await fetch(item.url, { signal: requestSignal });
            if (!imageResponse.ok) throw new Error('Could not retrieve the generated image.');
            imageMime = imageResponse.headers.get('content-type')?.split(';')[0] || '';
            image = Buffer.from(await imageResponse.arrayBuffer());
          } else {
            throw new Error('Image provider returned no image data.');
          }
        }
      } catch (error) {
        if (signal.aborted) throw error;
        lastError = error instanceof Error ? error.message : 'The image provider could not complete the request.';
        continue;
      }
      // Provider headers and b64 responses can label JPEG/WebP output as PNG.
      const metadata = await sharp(image, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata().catch(() => null);
      imageMime = ({ png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[metadata?.format || ''];
      if (!imageMime) {
        lastError = 'Image provider returned an unreadable or unsupported image.';
        continue;
      }
      const extension = imageMime === 'image/jpeg' ? 'jpg' : imageMime === 'image/webp' ? 'webp' : 'png';
      const file = new File([new Uint8Array(image)], 'generated-image.' + extension, { type: imageMime });
      const saved = await storeUpload(userId, file, { ...await getUploadSettings(prisma), allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'] }, true);
      return { file, saved };
    }
  }
  throw new Error(lastError);
}
