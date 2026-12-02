-- DropIndex
DROP INDEX "students_salesforceUserId_key";

-- DropIndex
DROP INDEX "users_salesforceUserId_key";

-- CreateIndex
CREATE INDEX "students_salesforceUserId_idx" ON "students"("salesforceUserId");

-- CreateIndex
CREATE UNIQUE INDEX "students_assignedSandboxId_salesforceUserId_key" ON "students"("assignedSandboxId", "salesforceUserId");
