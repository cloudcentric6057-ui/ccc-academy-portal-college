-- CreateTable
CREATE TABLE "public_inquiries" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "organization" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "inquiryType" TEXT NOT NULL,
    "organizationType" TEXT,
    "interestedProgramme" TEXT NOT NULL,
    "preferredTrack" TEXT NOT NULL,
    "message" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "public_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "public_inquiries_createdAt_idx" ON "public_inquiries"("createdAt");

-- CreateIndex
CREATE INDEX "public_inquiries_email_idx" ON "public_inquiries"("email");
