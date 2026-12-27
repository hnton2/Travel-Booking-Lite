import {
  BadRequestException,
  ConflictException,
  Injectable,
  OnModuleInit,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Booking } from "./schemas/booking";
import { HotelsService } from "../hotels/hotels.service";
import { CreateBooking } from "./dto/create-booking";
@Injectable()
export class BookingsService implements OnModuleInit {
  constructor(
    @InjectModel(Booking.name) private bookings: Model<Booking>,
    private hotels: HotelsService,
  ) {}
  async onModuleInit() {
    await this.bookings.init();
  }
  async create(input: CreateBooking, key: string) {
    let booking = await this.bookings.findOne({ key });
    if (!booking) {
      const today = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(new Date());
      const nights =
        (Date.parse(input.checkOut) - Date.parse(input.checkIn)) / 86400000;
      if (input.checkIn < today || nights < 1)
        throw new BadRequestException(
          "Choose a future stay of at least one night",
        );
      const hotel = await this.hotels.get(input.hotelId);
      try {
        booking = await this.bookings.create({
          ...input,
          key,
          nights,
          totalPrice: hotel.pricePerNight * nights,
        });
      } catch (error) {
        // A simultaneous retry can win the unique index race.
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === 11000
        ))
          throw error;
        booking = await this.bookings.findOne({ key }).orFail();
      }
    }
    for (const field of Object.keys(input) as (keyof CreateBooking)[]) {
      if (booking[field] !== input[field])
        throw new ConflictException(
          "This request key was already used for a different booking",
        );
    }
    return {
      id: booking._id.toString(),
      nights: booking.nights,
      totalPrice: booking.totalPrice,
    };
  }
}
