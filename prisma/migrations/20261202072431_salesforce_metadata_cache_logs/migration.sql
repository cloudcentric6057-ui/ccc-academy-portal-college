-- CreateTable
CREATE TABLE "metadata_sync_history" (
    "id" TEXT NOT NULL,
    "salesforceOrgId" TEXT NOT NULL,
    "salesforceOrganizationId" TEXT NOT NULL,
    "triggeredByUserId" TEXT,
    "syncScope" TEXT NOT NULL DEFAULT 'FULL',
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "totalObjectsCount" INTEGER NOT NULL DEFAULT 0,
    "standardObjectsCount" INTEGER NOT NULL DEFAULT 0,
    "customObjectsCount" INTEGER NOT NULL DEFAULT 0,
    "apexClassesCount" INTEGER NOT NULL DEFAULT 0,
    "apexTriggersCount" INTEGER NOT NULL DEFAULT 0,
    "validationRulesCount" INTEGER NOT NULL DEFAULT 0,
    "flowsCount" INTEGER NOT NULL DEFAULT 0,
    "recordTypesCount" INTEGER NOT NULL DEFAULT 0,
    "profilesCount" INTEGER NOT NULL DEFAULT 0,
    "permissionSetsCount" INTEGER NOT NULL DEFAULT 0,
    "customTabsCount" INTEGER NOT NULL DEFAULT 0,
    "auraCount" INTEGER NOT NULL DEFAULT 0,
    "lwcCount" INTEGER NOT NULL DEFAULT 0,
    "failedModules" JSONB,
    "errorMessage" TEXT,
    "durationMs" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "metadata_sync_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sandbox_metadata_cache" (
    "id" TEXT NOT NULL,
    "salesforceOrgId" TEXT NOT NULL,
    "salesforceOrganizationId" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "recordCount" INTEGER NOT NULL DEFAULT 0,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "sandbox_metadata_cache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salesforce_api_logs" (
    "id" TEXT NOT NULL,
    "salesforceOrgId" TEXT,
    "salesforceOrganizationId" TEXT,
    "userId" TEXT,
    "studentId" TEXT,
    "endpoint" TEXT NOT NULL,
    "httpMethod" TEXT NOT NULL DEFAULT 'GET',
    "statusCode" INTEGER,
    "success" BOOLEAN NOT NULL DEFAULT true,
    "durationMs" INTEGER,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salesforce_api_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "metadata_sync_history_salesforceOrgId_startedAt_idx" ON "metadata_sync_history"("salesforceOrgId", "startedAt");

-- CreateIndex
CREATE INDEX "metadata_sync_history_salesforceOrganizationId_idx" ON "metadata_sync_history"("salesforceOrganizationId");

-- CreateIndex
CREATE INDEX "sandbox_metadata_cache_salesforceOrgId_salesforceOrganizati_idx" ON "sandbox_metadata_cache"("salesforceOrgId", "salesforceOrganizationId");

-- CreateIndex
CREATE UNIQUE INDEX "sandbox_metadata_cache_salesforceOrgId_moduleKey_key" ON "sandbox_metadata_cache"("salesforceOrgId", "moduleKey");

-- CreateIndex
CREATE INDEX "salesforce_api_logs_salesforceOrgId_createdAt_idx" ON "salesforce_api_logs"("salesforceOrgId", "createdAt");

-- CreateIndex
CREATE INDEX "salesforce_api_logs_studentId_createdAt_idx" ON "salesforce_api_logs"("studentId", "createdAt");

-- AddForeignKey
ALTER TABLE "metadata_sync_history" ADD CONSTRAINT "metadata_sync_history_salesforceOrgId_fkey" FOREIGN KEY ("salesforceOrgId") REFERENCES "salesforce_orgs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sandbox_metadata_cache" ADD CONSTRAINT "sandbox_metadata_cache_salesforceOrgId_fkey" FOREIGN KEY ("salesforceOrgId") REFERENCES "salesforce_orgs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salesforce_api_logs" ADD CONSTRAINT "salesforce_api_logs_salesforceOrgId_fkey" FOREIGN KEY ("salesforceOrgId") REFERENCES "salesforce_orgs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
