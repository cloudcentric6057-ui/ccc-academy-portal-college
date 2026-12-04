import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  Req,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiConsumes } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RoleCode } from '@prisma/client';
import { PostmanCollectionsService } from './postman-collections.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { EmptyToUndefined, Trim } from '../../common/validation/field-validators';

class ImportPostmanDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Target Salesforce Org / Sandbox.' })
  salesforceOrgId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  notes?: string;
}

@ApiTags('Postman Collections')
@Controller('postman-collections')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class PostmanCollectionsController {
  constructor(private readonly postman: PostmanCollectionsService) {}

  @Get()
  @RequirePermissions('postman:read')
  list(@Query('salesforceOrgId') salesforceOrgId?: string) {
    return this.postman.list(salesforceOrgId);
  }

  @Get(':id')
  @RequirePermissions('postman:read')
  findOne(@Param('id') id: string) {
    return this.postman.findOne(id);
  }

  @Post('import')
  @RequirePermissions('postman:write')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  importCollection(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ImportPostmanDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.postman.importCollection(dto.salesforceOrgId, file, dto.notes, userId, getClientMeta(req));
  }

  @Delete(':id')
  @RequirePermissions('postman:write')
  remove(@Param('id') id: string) {
    return this.postman.deleteCollection(id);
  }
}
