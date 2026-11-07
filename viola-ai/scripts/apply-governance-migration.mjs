import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function hasColumn(table, column) {
  const rows = await prisma.$queryRawUnsafe(`SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${table}' AND COLUMN_NAME = '${column}' LIMIT 1`);
  return rows.length > 0;
}

async function hasIndex(table, index) {
  const rows = await prisma.$queryRawUnsafe(`SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${table}' AND INDEX_NAME = '${index}' LIMIT 1`);
  return rows.length > 0;
}

async function main() {
  if (!await hasColumn('User', 'canChangePassword')) await prisma.$executeRawUnsafe('ALTER TABLE `User` ADD COLUMN `canChangePassword` BOOLEAN NOT NULL DEFAULT true');
  const expiresNullable = await prisma.$queryRawUnsafe("SELECT IS_NULLABLE AS nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ApiKey' AND COLUMN_NAME = 'expiresAt' LIMIT 1");
  if (expiresNullable[0]?.nullable !== 'YES') await prisma.$executeRawUnsafe('ALTER TABLE `ApiKey` MODIFY `expiresAt` DATETIME(3) NULL');
  if (!await hasColumn('UsageEvent', 'apiKeyId')) await prisma.$executeRawUnsafe('ALTER TABLE `UsageEvent` ADD COLUMN `apiKeyId` VARCHAR(191) NULL');
  if (!await hasIndex('UsageEvent', 'UsageEvent_apiKeyId_idx')) await prisma.$executeRawUnsafe('CREATE INDEX `UsageEvent_apiKeyId_idx` ON `UsageEvent`(`apiKeyId`)');
}

main().finally(() => prisma.$disconnect());
