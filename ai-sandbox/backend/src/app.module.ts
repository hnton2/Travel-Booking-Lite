import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { MongooseModule } from "@nestjs/mongoose";
import { validate } from "./config/env";
import { HotelsModule } from "./modules/hotels/hotels.module";
import { BookingsModule } from "./modules/bookings/bookings.module";
import { HealthController } from "./modules/health/health.controller";
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>("MONGODB_URI"),
        retryAttempts: 2,
      }),
    }),
    HotelsModule,
    BookingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
