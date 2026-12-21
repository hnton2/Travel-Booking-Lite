import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/error-response.dto.js';
import { HotelDto, HotelListDto } from './dto/hotel.dto.js';
import { SearchHotelsQuery } from './dto/search-hotels.query.js';
import { HotelsService } from './hotels.service.js';

@ApiTags('hotels')
@Controller('hotels')
export class HotelsController {
  constructor(private readonly hotels: HotelsService) {}

  @Get()
  @ApiOperation({ summary: 'Tìm khách sạn, giá thấp xếp trước' })
  @ApiOkResponse({ type: HotelListDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDATION_ERROR',
  })
  search(@Query() query: SearchHotelsQuery): Promise<HotelListDto> {
    return this.hotels.search(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết một khách sạn' })
  @ApiOkResponse({ type: HotelDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'HOTEL_NOT_FOUND',
  })
  findOne(@Param('id') id: string): Promise<HotelDto> {
    return this.hotels.findOne(id);
  }
}
