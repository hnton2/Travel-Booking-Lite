import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { HotelsModule } from './hotels/hotels.module.js';
import { SupabaseModule } from './supabase/supabase.module.js';

@Module({
  imports: [SupabaseModule, HotelsModule],
  controllers: [HealthController],
})
export class AppModule {}
