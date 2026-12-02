import { Module } from '@nestjs/common';
import { PostmanCollectionsService } from './postman-collections.service';
import { PostmanCollectionsController } from './postman-collections.controller';

@Module({
  controllers: [PostmanCollectionsController],
  providers: [PostmanCollectionsService],
  exports: [PostmanCollectionsService],
})
export class PostmanCollectionsModule {}
