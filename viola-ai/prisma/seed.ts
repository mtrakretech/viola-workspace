import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial models...');

  const initialModels = [
    {
      id: 'gpt-4o-mini',
      name: 'GPT-4o Mini (Fast Writer)',
      contextSize: 128000,
      isActive: true,
      supportsTools: true,
    },
    {
      id: 'gpt-4o',
      name: 'GPT-4o (High Intelligence)',
      contextSize: 128000,
      isActive: true,
      supportsTools: true,
    },
    {
      id: 'claude-3-5-sonnet',
      name: 'Claude 3.5 Sonnet (Deep Reasoning & Coding)',
      contextSize: 200000,
      isActive: true,
      supportsTools: true,
    },
    {
      id: 'claude-3-5-haiku',
      name: 'Claude 3.5 Haiku (Ultra Fast)',
      contextSize: 200000,
      isActive: true,
      supportsTools: true,
    },
  ];

  for (const model of initialModels) {
    await prisma.model.upsert({
      where: { id: model.id },
      update: {
        name: model.name,
        contextSize: model.contextSize,
        isActive: model.isActive,
        supportsTools: model.supportsTools,
      },
      create: model,
    });
  }

  const email = process.env.SUPER_ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (email && password) {
    await prisma.user.upsert({
      where: { email },
      update: {
        role: 'SUPER_ADMIN',
        status: 'APPROVED',
      },
      create: {
        email,
        displayName: process.env.SUPER_ADMIN_NAME?.trim() || 'Viola Administrator',
        passwordHash: await bcrypt.hash(password, 10),
        role: 'SUPER_ADMIN',
        status: 'APPROVED',
      },
    });
  }

  console.log('Seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
