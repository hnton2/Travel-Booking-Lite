import {
  IsEmail,
  IsISO8601,
  IsString,
  Matches,
  MaxLength,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
export class CreateBooking {
  @ApiProperty() @IsString() @Matches(/^HT-\d{3}$/) hotelId!: string;
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(100) guestName!: string;
  @ApiProperty() @IsEmail() guestEmail!: string;
  @ApiProperty({ format: "date" })
  @Matches(/^\d{4}-\d\d-\d\d$/)
  @IsISO8601({ strict: true })
  checkIn!: string;
  @ApiProperty({ format: "date" })
  @Matches(/^\d{4}-\d\d-\d\d$/)
  @IsISO8601({ strict: true })
  checkOut!: string;
}
