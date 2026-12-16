-- AlterEnum
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE "VerificationStatus" ADD VALUE IF NOT EXISTS 'ERROR';

-- AlterTable: add verification metadata fields on salesforce_oauth_connections
ALTER TABLE "salesforce_oauth_connections"
  ADD COLUMN IF NOT EXISTS "salesforceEmail" TEXT,
  ADD COLUMN IF NOT EXISTS "salesforceOrgName" TEXT,
  ADD COLUMN IF NOT EXISTS "environmentType" TEXT,
  ADD COLUMN IF NOT EXISTS "connectionStatus" TEXT NOT NULL DEFAULT 'VERIFIED',
  ADD COLUMN IF NOT EXISTS "verificationError" TEXT,
  ADD COLUMN IF NOT EXISTS "lastSyncedAt" TIMESTAMP(3);
