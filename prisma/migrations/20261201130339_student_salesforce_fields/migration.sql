-- AlterTable
ALTER TABLE "students" ADD COLUMN     "lastLoginAttemptAt" TIMESTAMP(3),
ADD COLUMN     "lastSuccessfulLoginAt" TIMESTAMP(3),
ADD COLUMN     "salesforceEmail" TEXT,
ADD COLUMN     "salesforceOrganizationId" TEXT,
ADD COLUMN     "salesforceSandboxName" TEXT;
