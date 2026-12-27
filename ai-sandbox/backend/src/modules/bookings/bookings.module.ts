import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { Booking, BookingSchema } from "./schemas/booking";
import { BookingsController } from "./bookings.controller";
import { BookingsService } from "./bookings.service";
import { HotelsModule } from "../hotels/hotels.module";
@Module({
  imports: [
    HotelsModule,
    MongooseModule.forFeature([{ name: Booking.name, schema: BookingSchema }]),
  ],
  controllers: [BookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
