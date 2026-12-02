import { Module } from '@nestjs/common';
import { SalesforceOAuthService } from './salesforce-oauth.service';

@Module({
  providers: [SalesforceOAuthService],
  exports: [SalesforceOAuthService],
})
export class SalesforceOAuthModule {}
