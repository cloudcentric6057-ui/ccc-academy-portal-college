import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsController } from './students.controller';
import { CoordinatorStudentsService } from './coordinator-students.service';
import { CoordinatorStudentsController } from './coordinator-students.controller';
import { CoordinatorStudentDetailsService } from './coordinator-student-details.service';

@Module({
  controllers: [StudentsController, CoordinatorStudentsController],
  providers: [StudentsService, CoordinatorStudentsService, CoordinatorStudentDetailsService],
  exports: [StudentsService, CoordinatorStudentsService, CoordinatorStudentDetailsService],
})
export class StudentsModule {}
