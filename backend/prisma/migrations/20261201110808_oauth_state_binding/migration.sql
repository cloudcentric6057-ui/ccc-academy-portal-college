-- AlterTable
ALTER TABLE "oauth_states" ADD COLUMN     "expectedUserId" TEXT,
ADD COLUMN     "frontendOrigin" TEXT;
