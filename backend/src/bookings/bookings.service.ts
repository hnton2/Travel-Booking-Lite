import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../common/app.exception.js';
import { HotelsService } from '../hotels/hotels.service.js';
import { SUPABASE, type Supabase } from '../supabase/supabase.module.js';
import type { BookingDto } from './dto/booking.dto.js';
import type { CreateBookingDto } from './dto/create-booking.dto.js';

const BOOKING_COLUMNS =
  'id, status, hotel:hotels(id, name, city), checkIn:check_in, checkOut:check_out, nights, pricePerNight:price_per_night, totalPrice:total_price, guestName:guest_name, guestEmail:guest_email, createdAt:created_at, cancelledAt:cancelled_at';

const UNIQUE_VIOLATION = '23505';

// en-CA formats dates as YYYY-MM-DD. Workers run in UTC, the hotels do not.
const vietnamDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
});

@Injectable()
export class BookingsService {
  constructor(
    @Inject(SUPABASE) private readonly supabase: Supabase,
    private readonly hotels: HotelsService,
  ) {}

  /**
   * Calling again with the same key returns the first booking in its current
   * state, instead of creating another one.
   */
  async create(
    input: CreateBookingDto,
    idempotencyKey: string,
  ): Promise<BookingDto> {
    const existing = await this.findByKey(idempotencyKey);
    if (existing) return this.replay(existing, input);

    this.assertValidStay(input);
    const hotel = await this.hotels.findOne(input.hotelId);

    const { data, error } = await this.supabase
      .from('bookings')
      .insert({
        hotel_id: hotel.id,
        check_in: input.checkIn,
        check_out: input.checkOut,
        guest_name: input.guestName,
        guest_email: input.guestEmail,
        price_per_night: hotel.pricePerNight,
        idempotency_key: idempotencyKey,
      })
      .select(BOOKING_COLUMNS)
      .single();

    if (!error) return data;
    if (error.code === UNIQUE_VIOLATION) {
      // A concurrent request with this key got in after the lookup above.
      const winner = await this.findByKey(idempotencyKey);
      if (winner) return this.replay(winner, input);
    }
    throw error;
  }

  async findOne(id: string): Promise<BookingDto> {
    const { data } = await this.supabase
      .from('bookings')
      .select(BOOKING_COLUMNS)
      .eq('id', id)
      .maybeSingle()
      .throwOnError();

    if (!data) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'BOOKING_NOT_FOUND',
        `Không có booking nào có id "${id}". Kiểm tra lại mã booking, ví dụ BK-1001.`,
      );
    }
    return data;
  }

  async cancel(id: string): Promise<BookingDto> {
    // The status filter makes this atomic: of two concurrent cancels, only one
    // updates a row.
    const { data } = await this.supabase
      .from('bookings')
      .update({ status: 'CANCELLED', cancelled_at: new Date().toISOString() })
      .eq('id', id)
      .eq('status', 'CONFIRMED')
      .select(BOOKING_COLUMNS)
      .maybeSingle()
      .throwOnError();

    if (data) return data;

    const booking = await this.findOne(id);
    throw new AppException(
      HttpStatus.CONFLICT,
      'BOOKING_ALREADY_CANCELLED',
      `Booking "${booking.id}" đã được hủy trước đó, không cần hủy lại.`,
    );
  }

  private async findByKey(idempotencyKey: string): Promise<BookingDto | null> {
    const { data } = await this.supabase
      .from('bookings')
      .select(BOOKING_COLUMNS)
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle()
      .throwOnError();
    return data;
  }

  private replay(booking: BookingDto, input: CreateBookingDto): BookingDto {
    const sameRequest =
      booking.hotel.id === input.hotelId &&
      booking.checkIn === input.checkIn &&
      booking.checkOut === input.checkOut &&
      booking.guestName === input.guestName &&
      booking.guestEmail === input.guestEmail;
    if (!sameRequest) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'IDEMPOTENCY_KEY_REUSED',
        'Idempotency-Key này đã dùng cho một lần đặt phòng khác. Tạo key mới cho lần đặt này.',
      );
    }
    return booking;
  }

  private assertValidStay({ checkIn, checkOut }: CreateBookingDto): void {
    // YYYY-MM-DD strings sort in date order.
    const details: string[] = [];
    const today = vietnamDate.format(new Date());
    if (checkIn < today) {
      details.push(`checkIn must not be before today (${today})`);
    }
    if (checkOut <= checkIn) {
      details.push('checkOut must be after checkIn');
    }
    if (details.length > 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_STAY_DATES',
        'Ngày nhận hoặc trả phòng không hợp lệ, xem details.',
        details,
      );
    }
  }
}
