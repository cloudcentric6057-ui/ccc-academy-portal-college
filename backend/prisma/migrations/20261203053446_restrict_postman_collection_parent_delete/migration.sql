-- DropForeignKey
ALTER TABLE "postman_collections" DROP CONSTRAINT "postman_collections_salesforceOrgId_fkey";

-- AddForeignKey
ALTER TABLE "postman_collections" ADD CONSTRAINT "postman_collections_salesforceOrgId_fkey" FOREIGN KEY ("salesforceOrgId") REFERENCES "salesforce_orgs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
