import { prisma } from '@/lib/prisma';

let ready: Promise<void> | undefined;

export function ensureClientSchema() {
  ready ||= (async () => {
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS Client (
      id VARCHAR(191) NOT NULL PRIMARY KEY, name VARCHAR(191) NOT NULL, slug VARCHAR(191) NOT NULL UNIQUE,
      description TEXT NULL, isShared BOOLEAN NOT NULL DEFAULT false, createdById VARCHAR(191) NOT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updatedAt DATETIME(3) NOT NULL,
      INDEX Client_name_idx (name), INDEX Client_isShared_idx (isShared),
      CONSTRAINT Client_createdById_fkey FOREIGN KEY (createdById) REFERENCES User(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS ClientMemoryFile (
      id VARCHAR(191) NOT NULL PRIMARY KEY, clientId VARCHAR(191) NOT NULL, path VARCHAR(191) NOT NULL,
      content MEDIUMTEXT NOT NULL, version VARCHAR(191) NOT NULL, sizeBytes INTEGER NOT NULL DEFAULT 0,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updatedAt DATETIME(3) NOT NULL,
      UNIQUE KEY ClientMemoryFile_clientId_path_key (clientId, path), INDEX ClientMemoryFile_clientId_idx (clientId),
      CONSTRAINT ClientMemoryFile_clientId_fkey FOREIGN KEY (clientId) REFERENCES Client(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS ClientMemoryRevision (
      id VARCHAR(191) NOT NULL PRIMARY KEY, fileId VARCHAR(191) NOT NULL, content MEDIUMTEXT NOT NULL,
      version VARCHAR(191) NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX ClientMemoryRevision_fileId_createdAt_idx (fileId, createdAt),
      CONSTRAINT ClientMemoryRevision_fileId_fkey FOREIGN KEY (fileId) REFERENCES ClientMemoryFile(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS MemoryRevision (
      id VARCHAR(191) NOT NULL PRIMARY KEY, fileId VARCHAR(191) NOT NULL, content MEDIUMTEXT NOT NULL,
      version VARCHAR(191) NOT NULL, createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX MemoryRevision_fileId_createdAt_idx (fileId, createdAt),
      CONSTRAINT MemoryRevision_fileId_fkey FOREIGN KEY (fileId) REFERENCES MemoryFile(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    const columns = await prisma.$queryRawUnsafe<{ count: bigint }[]>(`SELECT COUNT(*) AS count FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'MemoryFile' AND COLUMN_NAME = 'isShared'`);
    if (Number(columns[0]?.count || 0) === 0) await prisma.$executeRawUnsafe('ALTER TABLE MemoryFile ADD COLUMN isShared BOOLEAN NOT NULL DEFAULT false');
  })().catch((error) => { ready = undefined; throw error; });
  return ready;
}
