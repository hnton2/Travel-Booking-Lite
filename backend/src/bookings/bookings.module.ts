import { Module } from '@nestjs/common';
import { HotelsModule } from '../hotels/hotels.module.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

@Module({
  imports: [HotelsModule],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
