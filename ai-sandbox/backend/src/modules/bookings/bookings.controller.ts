import {
  Body,
  Controller,
  Headers,
  Post,
  BadRequestException,
} from "@nestjs/common";
import { ApiHeader } from "@nestjs/swagger";
import { isUUID } from "class-validator";
import { BookingsService } from "./bookings.service";
import { CreateBooking } from "./dto/create-booking";
@Controller("bookings")
export class BookingsController {
  constructor(private bookings: BookingsService) {}
  @Post()
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "UUID per reservation attempt. Reuse for retries.",
  })
  create(
    @Body() input: CreateBooking,
    @Headers("idempotency-key") key: string,
  ) {
    if (!isUUID(key, "4"))
      throw new BadRequestException("Send a UUID v4 Idempotency-Key");
    return this.bookings.create(input, key);
  }
}
