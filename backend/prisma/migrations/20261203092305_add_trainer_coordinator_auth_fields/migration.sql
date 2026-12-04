-- AlterTable
ALTER TABLE "coordinators" ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "passwordUpdatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "trainers" ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "passwordUpdatedAt" TIMESTAMP(3);
