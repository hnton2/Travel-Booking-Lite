import { Module } from '@nestjs/common';
import { BookingsModule } from './bookings/bookings.module.js';
import { HealthController } from './health/health.controller.js';
import { HotelsModule } from './hotels/hotels.module.js';
import { SupabaseModule } from './supabase/supabase.module.js';

@Module({
  imports: [SupabaseModule, HotelsModule, BookingsModule],
  controllers: [HealthController],
})
export class AppModule {}
