ALTER TABLE `User` ADD COLUMN `workspaceUserId` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `User_workspaceUserId_key` ON `User`(`workspaceUserId`);
ALTER TABLE `Conversation` ADD COLUMN `workspaceClientId` VARCHAR(191) NULL;
CREATE INDEX `Conversation_userId_workspaceClientId_idx` ON `Conversation`(`userId`, `workspaceClientId`);
