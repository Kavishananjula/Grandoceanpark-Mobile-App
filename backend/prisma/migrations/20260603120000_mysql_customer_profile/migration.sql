-- Customer profile & settings (run after switching provider to mysql)
ALTER TABLE `customers` ADD COLUMN `address` VARCHAR(500) NULL;
ALTER TABLE `customers` ADD COLUMN `password_hash` VARCHAR(191) NULL;
ALTER TABLE `customers` ADD COLUMN `notifications_enabled` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `customers` ADD COLUMN `privacy_policy_accepted` BOOLEAN NOT NULL DEFAULT false;
