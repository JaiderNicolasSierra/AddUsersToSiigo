import { Module } from '@nestjs/common';
import { SiigoAuthService } from './siigo-auth.service';
import { SiigoCustomersService } from './siigo-customers.service';

@Module({
  providers: [SiigoAuthService, SiigoCustomersService],
  exports: [SiigoAuthService, SiigoCustomersService],
})
export class SiigoModule {}
