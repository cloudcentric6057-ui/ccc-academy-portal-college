-- AlterTable
ALTER TABLE "metadata_sync_history" ADD COLUMN     "sampleObjectName" TEXT,
ADD COLUMN     "studentId" TEXT,
ADD COLUMN     "syncJobId" TEXT,
ADD COLUMN     "totalFieldsCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "triggerMode" TEXT NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "metadata_sync_jobs" (
    "id" TEXT NOT NULL,
    "triggeredByUserId" TEXT,
    "scope" TEXT NOT NULL DEFAULT 'ALL_SANDBOXES',
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "totalOrgs" INTEGER NOT NULL DEFAULT 0,
    "completedOrgs" INTEGER NOT NULL DEFAULT 0,
    "failedOrgs" INTEGER NOT NULL DEFAULT 0,
    "targetOrgIds" JSONB,
    "summaryJson" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "metadata_sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "metadata_sync_jobs_status_createdAt_idx" ON "metadata_sync_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "metadata_sync_history_studentId_startedAt_idx" ON "metadata_sync_history"("studentId", "startedAt");

-- CreateIndex
CREATE INDEX "metadata_sync_history_syncJobId_idx" ON "metadata_sync_history"("syncJobId");

-- AddForeignKey
ALTER TABLE "metadata_sync_history" ADD CONSTRAINT "metadata_sync_history_syncJobId_fkey" FOREIGN KEY ("syncJobId") REFERENCES "metadata_sync_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
