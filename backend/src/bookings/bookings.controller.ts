import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/error-response.dto.js';
import { BookingsService } from './bookings.service.js';
import { BookingDto } from './dto/booking.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { IdempotencyKey } from './idempotency-key.decorator.js';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({
    summary: 'Đặt phòng',
    description:
      'Gọi lại với cùng Idempotency-Key và cùng nội dung thì nhận lại booking đã tạo, không đặt trùng.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID do client tạo, mỗi lần đặt phòng một UUID',
  })
  @ApiCreatedResponse({ type: BookingDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDATION_ERROR, INVALID_STAY_DATES, IDEMPOTENCY_KEY_REQUIRED',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'HOTEL_NOT_FOUND',
  })
  @ApiUnprocessableEntityResponse({
    type: ErrorResponseDto,
    description: 'IDEMPOTENCY_KEY_REUSED',
  })
  create(
    @Body() input: CreateBookingDto,
    @IdempotencyKey() idempotencyKey: string,
  ): Promise<BookingDto> {
    return this.bookings.create(input, idempotencyKey);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem một booking' })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BOOKING_NOT_FOUND',
  })
  findOne(@Param('id') id: string): Promise<BookingDto> {
    return this.bookings.findOne(id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Hủy một booking' })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BOOKING_NOT_FOUND',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'BOOKING_ALREADY_CANCELLED',
  })
  cancel(@Param('id') id: string): Promise<BookingDto> {
    return this.bookings.cancel(id);
  }
}
