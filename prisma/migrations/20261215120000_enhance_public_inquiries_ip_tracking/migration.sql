-- AlterTable: rename ipAddress/userAgent to ip_address/user_agent and add submitted_at & submission_status
ALTER TABLE "public_inquiries" RENAME COLUMN "ipAddress" TO "ip_address";
ALTER TABLE "public_inquiries" RENAME COLUMN "userAgent" TO "user_agent";

ALTER TABLE "public_inquiries"
  ADD COLUMN "submission_status" TEXT NOT NULL DEFAULT 'RECEIVED',
  ADD COLUMN "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

UPDATE "public_inquiries" SET "submitted_at" = "createdAt";

-- CreateIndex
CREATE INDEX "public_inquiries_submitted_at_idx" ON "public_inquiries"("submitted_at");
CREATE INDEX "public_inquiries_ip_address_submitted_at_idx" ON "public_inquiries"("ip_address", "submitted_at");
CREATE INDEX "public_inquiries_email_submitted_at_idx" ON "public_inquiries"("email", "submitted_at");
CREATE INDEX "public_inquiries_submission_status_idx" ON "public_inquiries"("submission_status");
