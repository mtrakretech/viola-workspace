import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { encryptSecret, decryptSecret } from '@/lib/crypto';
import { z } from 'zod';

const settingsSchema = z.object({
  ninerouterBaseUrl: z.string().url().optional(),
  ninerouterApiKey: z.string().optional(),
  appName: z.string().min(1).optional(),
  maxUploadMb: z.number().int().min(1).max(100).optional(),
  endpoints: z.array(z.object({ baseUrl: z.string().url(), apiKey: z.string().min(1) })).max(5).optional(),
});

export async function GET() {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const baseUrlSetting = await prisma.systemSetting.findUnique({ where: { key: 'NINEROUTER_BASE_URL' } });
    const apiKeySetting = await prisma.systemSetting.findUnique({ where: { key: 'NINEROUTER_API_KEY' } });
    const appNameSetting = await prisma.systemSetting.findUnique({ where: { key: 'APP_NAME' } });
    const uploadSetting = await prisma.systemSetting.findUnique({ where: { key: 'UPLOAD_SETTINGS' } });

    const baseUrl = baseUrlSetting?.value || process.env.NINEROUTER_BASE_URL || 'https://9router.mtrsoft.work/v1';
    const hasApiKey = Boolean(apiKeySetting?.value || process.env.NINEROUTER_API_KEY);
    const appName = appNameSetting?.value || process.env.NEXT_PUBLIC_APP_NAME || 'Viola AI';

    // Masked API key hint
    let maskedKey = '';
    if (apiKeySetting?.value) {
      const raw = decryptSecret(apiKeySetting.value) || apiKeySetting.value;
      maskedKey = raw.length > 8 ? `${raw.slice(0, 4)}...${raw.slice(-4)}` : '••••••••';
    } else if (process.env.NINEROUTER_API_KEY) {
      const raw = process.env.NINEROUTER_API_KEY;
      maskedKey = raw.length > 8 ? `${raw.slice(0, 4)}...${raw.slice(-4)}` : '••••••••';
    }

    return NextResponse.json({
      ninerouterBaseUrl: baseUrl,
      hasApiKey,
      maskedKey,
      appName,
      maxUploadMb: (() => { try { return JSON.parse(uploadSetting?.value || '{}').maxBytes / 1024 / 1024 || 40; } catch { return 40; } })(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || 'Invalid input' }, { status: 400 });
    }

    const { ninerouterBaseUrl, ninerouterApiKey, appName, maxUploadMb, endpoints } = parsed.data;

    if (ninerouterBaseUrl) {
      await prisma.systemSetting.upsert({
        where: { key: 'NINEROUTER_BASE_URL' },
        update: { value: ninerouterBaseUrl.trim() },
        create: { key: 'NINEROUTER_BASE_URL', value: ninerouterBaseUrl.trim() },
      });
    }

    if (ninerouterApiKey && ninerouterApiKey.trim().length > 0) {
      const encryptedKey = encryptSecret(ninerouterApiKey.trim());
      await prisma.systemSetting.upsert({
        where: { key: 'NINEROUTER_API_KEY' },
        update: { value: encryptedKey },
        create: { key: 'NINEROUTER_API_KEY', value: encryptedKey },
      });
    }
    if (endpoints) {
      const encryptedEndpoints = endpoints.map((endpoint) => ({ baseUrl: endpoint.baseUrl.trim(), apiKey: encryptSecret(endpoint.apiKey.trim()) }));
      await prisma.systemSetting.upsert({ where: { key: 'NINEROUTER_ENDPOINTS' }, update: { value: JSON.stringify(encryptedEndpoints), isEncrypted: true }, create: { key: 'NINEROUTER_ENDPOINTS', value: JSON.stringify(encryptedEndpoints), isEncrypted: true } });
    }

    if (appName) {
      await prisma.systemSetting.upsert({
        where: { key: 'APP_NAME' },
        update: { value: appName.trim() },
        create: { key: 'APP_NAME', value: appName.trim() },
      });
    }
    if (maxUploadMb) {
      await prisma.systemSetting.upsert({ where: { key: 'UPLOAD_SETTINGS' }, update: { value: JSON.stringify({ maxBytes: maxUploadMb * 1024 * 1024 }) }, create: { key: 'UPLOAD_SETTINGS', value: JSON.stringify({ maxBytes: maxUploadMb * 1024 * 1024 }) } });
    }

    await prisma.adminAuditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_SETTINGS',
        details: 'System settings updated (9router config / branding)',
      },
    });

    return NextResponse.json({ success: true, message: 'Settings saved successfully' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to save settings' }, { status: 500 });
  }
}
