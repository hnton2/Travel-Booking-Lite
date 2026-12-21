import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../common/app.exception.js';
import { SUPABASE, type Supabase } from '../supabase/supabase.module.js';
import type { HotelDto, HotelListDto } from './dto/hotel.dto.js';
import type { SearchHotelsQuery } from './dto/search-hotels.query.js';

const HOTEL_COLUMNS =
  'id, name, city, address, description, pricePerNight:price_per_night, rating, amenities';

@Injectable()
export class HotelsService {
  constructor(@Inject(SUPABASE) private readonly supabase: Supabase) {}

  async search(query: SearchHotelsQuery): Promise<HotelListDto> {
    let request = this.supabase
      .from('hotels')
      .select(HOTEL_COLUMNS, { count: 'exact' });

    if (query.city) {
      // "Hồ Chí Minh" must match "tp. ho chi minh", punctuation included.
      request = request.ilike(
        'city_search',
        `%${query.city.replaceAll(' ', '%')}%`,
      );
    }
    if (query.minPrice !== undefined) {
      request = request.gte('price_per_night', query.minPrice);
    }
    if (query.maxPrice !== undefined) {
      request = request.lte('price_per_night', query.maxPrice);
    }

    const { data, count } = await request
      .order('price_per_night')
      .order('id')
      .limit(query.limit ?? 20)
      .throwOnError();

    return { items: data, total: count ?? data.length };
  }

  async findOne(id: string): Promise<HotelDto> {
    const { data } = await this.supabase
      .from('hotels')
      .select(HOTEL_COLUMNS)
      .eq('id', id)
      .maybeSingle()
      .throwOnError();

    if (!data) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'HOTEL_NOT_FOUND',
        `Không có khách sạn nào có id "${id}". Hãy tìm lại bằng GET /api/hotels.`,
      );
    }
    return data;
  }
}
