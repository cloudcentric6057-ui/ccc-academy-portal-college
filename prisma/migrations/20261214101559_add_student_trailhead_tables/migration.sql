-- CreateTable
CREATE TABLE "student_trailhead_profiles" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "trailblazerUsername" TEXT NOT NULL,
    "profileUrl" TEXT NOT NULL,
    "profileImageUrl" TEXT,
    "profileVisibility" TEXT NOT NULL DEFAULT 'PUBLIC',
    "trailheadAccountId" TEXT,
    "currentRank" TEXT,
    "agentblazerStatus" TEXT,
    "totalPoints" INTEGER,
    "totalBadges" INTEGER,
    "totalSuperbadges" INTEGER,
    "totalTrailsCompleted" INTEGER,
    "certificationCount" INTEGER,
    "communityStats" JSONB,
    "verificationStatus" TEXT NOT NULL DEFAULT 'CONNECTED',
    "syncStatus" TEXT NOT NULL DEFAULT 'MANUAL_IMPORT_ONLY',
    "syncSource" TEXT NOT NULL DEFAULT 'AUTHORIZED_IMPORT',
    "syncMessage" TEXT,
    "lastVerifiedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_trailhead_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_trailhead_badges" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "badgeName" TEXT NOT NULL,
    "badgeImageUrl" TEXT,
    "badgeDescription" TEXT,
    "badgeCategory" TEXT NOT NULL DEFAULT 'MODULES',
    "pointsAwarded" INTEGER,
    "earnedAt" TIMESTAMP(3),
    "skills" JSONB,
    "sourceUrl" TEXT,
    "isSuperbadge" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_trailhead_badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_trailhead_certifications" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "certificationName" TEXT NOT NULL,
    "certificationCategory" TEXT NOT NULL,
    "certificationImageUrl" TEXT,
    "certificationDescription" TEXT,
    "earnedAt" TIMESTAMP(3),
    "verificationUrl" TEXT,
    "certificationStatus" TEXT,
    "statusAuthorized" BOOLEAN NOT NULL DEFAULT false,
    "lastVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_trailhead_certifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_trailhead_skills" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "skillName" TEXT NOT NULL,
    "skillCategory" TEXT,
    "proficiency" INTEGER,
    "relatedBadgesCount" INTEGER,
    "relatedTrailsCount" INTEGER,
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_trailhead_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_trailhead_sync_logs" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "syncSource" TEXT NOT NULL,
    "pointsBefore" INTEGER,
    "pointsAfter" INTEGER,
    "badgesBefore" INTEGER,
    "badgesAfter" INTEGER,
    "newBadgesCount" INTEGER NOT NULL DEFAULT 0,
    "newCertsCount" INTEGER NOT NULL DEFAULT 0,
    "rankBefore" TEXT,
    "rankAfter" TEXT,
    "message" TEXT,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_trailhead_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_trailhead_profiles_studentId_key" ON "student_trailhead_profiles"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_trailhead_profiles_trailblazerUsername_key" ON "student_trailhead_profiles"("trailblazerUsername");

-- CreateIndex
CREATE INDEX "student_trailhead_profiles_trailblazerUsername_idx" ON "student_trailhead_profiles"("trailblazerUsername");

-- CreateIndex
CREATE INDEX "student_trailhead_badges_studentId_earnedAt_idx" ON "student_trailhead_badges"("studentId", "earnedAt");

-- CreateIndex
CREATE UNIQUE INDEX "student_trailhead_badges_studentId_badgeName_key" ON "student_trailhead_badges"("studentId", "badgeName");

-- CreateIndex
CREATE INDEX "student_trailhead_certifications_studentId_idx" ON "student_trailhead_certifications"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_trailhead_certifications_studentId_certificationNam_key" ON "student_trailhead_certifications"("studentId", "certificationName");

-- CreateIndex
CREATE INDEX "student_trailhead_skills_studentId_idx" ON "student_trailhead_skills"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "student_trailhead_skills_studentId_skillName_key" ON "student_trailhead_skills"("studentId", "skillName");

-- CreateIndex
CREATE INDEX "student_trailhead_sync_logs_studentId_syncedAt_idx" ON "student_trailhead_sync_logs"("studentId", "syncedAt");

-- AddForeignKey
ALTER TABLE "student_trailhead_profiles" ADD CONSTRAINT "student_trailhead_profiles_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_badges" ADD CONSTRAINT "student_trailhead_badges_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_badges" ADD CONSTRAINT "student_trailhead_badges_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "student_trailhead_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_certifications" ADD CONSTRAINT "student_trailhead_certifications_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_certifications" ADD CONSTRAINT "student_trailhead_certifications_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "student_trailhead_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_skills" ADD CONSTRAINT "student_trailhead_skills_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_skills" ADD CONSTRAINT "student_trailhead_skills_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "student_trailhead_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_sync_logs" ADD CONSTRAINT "student_trailhead_sync_logs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_trailhead_sync_logs" ADD CONSTRAINT "student_trailhead_sync_logs_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "student_trailhead_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
