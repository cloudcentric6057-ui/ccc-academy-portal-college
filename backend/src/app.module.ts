import { Module } from '@nestjs/common';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { CryptoModule } from './common/crypto/crypto.module';
import {
  SessionAuthGuard,
  RolesGuard,
  PermissionsGuard,
} from './common/guards/auth.guards';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { SettingsModule } from './modules/settings/settings.module';
import { RolesModule } from './modules/roles/roles.module';
import { UsersModule } from './modules/users/users.module';
import { CollegesModule } from './modules/colleges/colleges.module';
import { CoursesModule } from './modules/courses/courses.module';
import { TrainersModule } from './modules/trainers/trainers.module';
import { CoordinatorsModule } from './modules/coordinators/coordinators.module';
import { BatchesModule } from './modules/batches/batches.module';
import { StudentsModule } from './modules/students/students.module';
import { SandboxesModule } from './modules/sandboxes/sandboxes.module';
import { PostmanCollectionsModule } from './modules/postman-collections/postman-collections.module';
import { SandboxAssignmentsModule } from './modules/sandbox-assignments/sandbox-assignments.module';
import { SalesforceOAuthModule } from './modules/salesforce-oauth/salesforce-oauth.module';
import { AuthModule } from './modules/auth/auth.module';
import { SalesforceApiModule } from './modules/salesforce-api/salesforce-api.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ReportsModule } from './modules/reports/reports.module';
import { TrailheadModule } from './modules/trailhead/trailhead.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { InquiriesModule } from './modules/inquiries/inquiries.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: (Number(config.get('THROTTLE_TTL_SECONDS')) || 60) * 1000,
          limit: Number(config.get('THROTTLE_LIMIT')) || 120,
        },
      ],
    }),
    PrismaModule,
    CryptoModule,
    AuditLogsModule,
    NotificationsModule,
    SettingsModule,
    RolesModule,
    UsersModule,
    CollegesModule,
    CoursesModule,
    TrainersModule,
    CoordinatorsModule,
    BatchesModule,
    StudentsModule,
    SandboxesModule,
    PostmanCollectionsModule,
    SandboxAssignmentsModule,
    SalesforceOAuthModule,
    AuthModule,
    SalesforceApiModule,
    DashboardModule,
    ReportsModule,
    TrailheadModule,
    CertificatesModule,
    InquiriesModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
