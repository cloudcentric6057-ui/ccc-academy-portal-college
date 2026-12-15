import { Module } from '@nestjs/common';
import { CoordinatorsService } from './coordinators.service';
import { CoordinatorsController } from './coordinators.controller';
import { CoordinatorProfileService } from './coordinator-profile.service';
import { CoordinatorProfileController } from './coordinator-profile.controller';

@Module({
  controllers: [CoordinatorsController, CoordinatorProfileController],
  providers: [CoordinatorsService, CoordinatorProfileService],
  exports: [CoordinatorsService, CoordinatorProfileService],
})
export class CoordinatorsModule {}
