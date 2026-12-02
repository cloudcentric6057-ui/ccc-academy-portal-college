import { Controller, Get, Patch, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedContextUser) {
    return this.notifications.listForUser(user.userId);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: AuthenticatedContextUser) {
    return this.notifications.markAllRead(user.userId);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthenticatedContextUser, @Param('id') id: string) {
    return this.notifications.markRead(user.userId, id);
  }
}
