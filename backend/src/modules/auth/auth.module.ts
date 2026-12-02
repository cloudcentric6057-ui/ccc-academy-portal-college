import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SalesforceOAuthModule } from '../salesforce-oauth/salesforce-oauth.module';

@Module({
  imports: [SalesforceOAuthModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
