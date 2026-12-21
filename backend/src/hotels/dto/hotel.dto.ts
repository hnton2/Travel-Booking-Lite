import { ApiProperty } from '@nestjs/swagger';

export class HotelDto {
  @ApiProperty({ example: 'HT-001' })
  id: string;

  @ApiProperty({ example: 'Sea View' })
  name: string;

  @ApiProperty({ example: 'Đà Nẵng' })
  city: string;

  @ApiProperty({ example: '12 Võ Nguyên Giáp, Sơn Trà' })
  address: string;

  @ApiProperty()
  description: string;

  @ApiProperty({ example: 950000, description: 'VND mỗi đêm' })
  pricePerNight: number;

  @ApiProperty({ type: Number, example: 4.5, nullable: true })
  rating: number | null;

  @ApiProperty({ type: [String], example: ['wifi', 'pool'] })
  amenities: string[];
}

export class HotelListDto {
  @ApiProperty({ type: [HotelDto] })
  items: HotelDto[];

  @ApiProperty({
    example: 2,
    description: 'Tổng số khách sạn khớp bộ lọc, có thể lớn hơn items.length',
  })
  total: number;
}
