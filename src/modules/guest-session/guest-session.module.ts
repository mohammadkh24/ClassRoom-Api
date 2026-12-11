import { Module } from '@nestjs/common';

import { GuestSessionService } from './guest-session.service';

@Module({
  providers: [GuestSessionService],
  exports: [GuestSessionService],
})
export class GuestSessionModule {}
