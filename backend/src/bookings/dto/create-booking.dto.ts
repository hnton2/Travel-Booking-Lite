import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsISO8601,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class CreateBookingDto {
  @ApiProperty({ example: 'HT-001' })
  @IsString()
  @IsNotEmpty()
  hotelId: string;

  @ApiProperty({ example: '2027-02-10', format: 'date' })
  @Matches(DATE_ONLY, { message: 'checkIn must be formatted as YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'checkIn must be a real date' })
  checkIn: string;

  @ApiProperty({ example: '2027-02-12', format: 'date' })
  @Matches(DATE_ONLY, { message: 'checkOut must be formatted as YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'checkOut must be a real date' })
  checkOut: string;

  @ApiProperty({ example: 'Nguyễn Văn An' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  guestName: string;

  @ApiProperty({ example: 'an@example.com' })
  @Transform(toEmail)
  @IsEmail()
  guestEmail: string;
}
