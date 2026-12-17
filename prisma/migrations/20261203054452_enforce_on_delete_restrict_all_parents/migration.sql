-- DropForeignKey
ALTER TABLE "batches" DROP CONSTRAINT "batches_courseId_fkey";

-- DropForeignKey
ALTER TABLE "batches" DROP CONSTRAINT "batches_sandboxOrgId_fkey";

-- DropForeignKey
ALTER TABLE "batches" DROP CONSTRAINT "batches_trainerId_fkey";

-- DropForeignKey
ALTER TABLE "salesforce_orgs" DROP CONSTRAINT "salesforce_orgs_collegeId_fkey";

-- DropForeignKey
ALTER TABLE "student_sandbox_assignments" DROP CONSTRAINT "student_sandbox_assignments_batchId_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_assignedSandboxId_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_courseId_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_trainerId_fkey";

-- DropForeignKey
ALTER TABLE "trainers" DROP CONSTRAINT "trainers_collegeId_fkey";

-- AddForeignKey
ALTER TABLE "trainers" ADD CONSTRAINT "trainers_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "trainers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_sandboxOrgId_fkey" FOREIGN KEY ("sandboxOrgId") REFERENCES "salesforce_orgs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salesforce_orgs" ADD CONSTRAINT "salesforce_orgs_collegeId_fkey" FOREIGN KEY ("collegeId") REFERENCES "colleges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "trainers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_assignedSandboxId_fkey" FOREIGN KEY ("assignedSandboxId") REFERENCES "salesforce_orgs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_sandbox_assignments" ADD CONSTRAINT "student_sandbox_assignments_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
