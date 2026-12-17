-- CreateTable
CREATE TABLE "certificate_templates" (
    "id" TEXT NOT NULL,
    "programmeId" TEXT,
    "templateName" TEXT NOT NULL,
    "templateConfiguration" JSONB NOT NULL,
    "logoPath" TEXT,
    "signaturePath" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_requirements" (
    "id" TEXT NOT NULL,
    "programmeId" TEXT,
    "requirementName" TEXT NOT NULL,
    "requirementType" TEXT NOT NULL,
    "description" TEXT,
    "minimumValue" DOUBLE PRECISION NOT NULL,
    "unitLabel" TEXT NOT NULL DEFAULT '%',
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "displayOrder" INTEGER NOT NULL DEFAULT 1,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificate_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_certificate_requirements" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "requirementId" TEXT NOT NULL,
    "currentValue" DOUBLE PRECISION,
    "requiredValue" DOUBLE PRECISION NOT NULL,
    "completionPercentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "requirementStatus" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "verifiedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_certificate_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_certificates" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "programmeId" TEXT,
    "batchId" TEXT,
    "certificateId" TEXT NOT NULL,
    "certificateStatus" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "eligibilityStatus" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "templateId" TEXT,
    "issueDate" TIMESTAMP(3),
    "expiryDate" TIMESTAMP(3),
    "pdfFilePath" TEXT,
    "verificationUrl" TEXT,
    "requestedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "revokeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "certificate_templates_programmeId_isActive_idx" ON "certificate_templates"("programmeId", "isActive");

-- CreateIndex
CREATE INDEX "certificate_requirements_programmeId_status_displayOrder_idx" ON "certificate_requirements"("programmeId", "status", "displayOrder");

-- CreateIndex
CREATE INDEX "student_certificate_requirements_studentId_idx" ON "student_certificate_requirements"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_certificate_requirements_studentId_requirementId_key" ON "student_certificate_requirements"("studentId", "requirementId");

-- CreateIndex
CREATE UNIQUE INDEX "student_certificates_studentId_key" ON "student_certificates"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_certificates_certificateId_key" ON "student_certificates"("certificateId");

-- CreateIndex
CREATE INDEX "student_certificates_certificateId_idx" ON "student_certificates"("certificateId");

-- CreateIndex
CREATE INDEX "student_certificates_certificateStatus_idx" ON "student_certificates"("certificateStatus");

-- AddForeignKey
ALTER TABLE "certificate_templates" ADD CONSTRAINT "certificate_templates_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificate_requirements" ADD CONSTRAINT "certificate_requirements_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificate_requirements" ADD CONSTRAINT "student_certificate_requirements_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificate_requirements" ADD CONSTRAINT "student_certificate_requirements_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "certificate_requirements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificates" ADD CONSTRAINT "student_certificates_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificates" ADD CONSTRAINT "student_certificates_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificates" ADD CONSTRAINT "student_certificates_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_certificates" ADD CONSTRAINT "student_certificates_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "certificate_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
