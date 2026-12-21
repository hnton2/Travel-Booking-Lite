import { ApiProperty } from '@nestjs/swagger';

export class BookingHotelDto {
  @ApiProperty({ example: 'HT-001' })
  id: string;

  @ApiProperty({ example: 'Sea View' })
  name: string;

  @ApiProperty({ example: 'Đà Nẵng' })
  city: string;
}

export class BookingDto {
  @ApiProperty({ example: 'BK-1001' })
  id: string;

  @ApiProperty({ enum: ['CONFIRMED', 'CANCELLED'] })
  status: 'CONFIRMED' | 'CANCELLED';

  @ApiProperty({ type: BookingHotelDto })
  hotel: BookingHotelDto;

  @ApiProperty({ example: '2027-02-10', format: 'date' })
  checkIn: string;

  @ApiProperty({ example: '2027-02-12', format: 'date' })
  checkOut: string;

  @ApiProperty({ example: 2 })
  nights: number;

  @ApiProperty({ example: 950000, description: 'VND, chốt tại lúc đặt' })
  pricePerNight: number;

  @ApiProperty({ example: 1900000, description: 'VND' })
  totalPrice: number;

  @ApiProperty({ example: 'Nguyễn Văn An' })
  guestName: string;

  @ApiProperty({ example: 'an@example.com' })
  guestEmail: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  cancelledAt: string | null;
}
