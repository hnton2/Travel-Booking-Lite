import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({ example: 'HOTEL_NOT_FOUND' })
  code: string;

  @ApiProperty({ example: 'Không có khách sạn nào có id "HT-999".' })
  message: string;

  @ApiPropertyOptional({ type: [String] })
  details?: string[];
}
