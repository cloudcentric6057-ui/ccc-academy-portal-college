import { Module } from '@nestjs/common';
import { SalesforceApiService } from './salesforce-api.service';
import { AdminSalesforceService } from './admin-salesforce.service';
import { SalesforceVerificationService } from './salesforce-verification.service';
import {
  SalesforceOverviewController,
  SalesforceObjectsController,
  SalesforceRecordsController,
  SalesforceMetadataController,
} from './salesforce-api.controller';
import { AdminSalesforceController } from './admin-salesforce.controller';
import { SalesforceOAuthModule } from '../salesforce-oauth/salesforce-oauth.module';

@Module({
  imports: [SalesforceOAuthModule],
  controllers: [
    SalesforceOverviewController,
    SalesforceObjectsController,
    SalesforceRecordsController,
    SalesforceMetadataController,
    AdminSalesforceController,
  ],
  providers: [SalesforceApiService, AdminSalesforceService, SalesforceVerificationService],
  exports: [SalesforceApiService, AdminSalesforceService, SalesforceVerificationService],
})
export class SalesforceApiModule {}
