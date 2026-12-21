import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { normalizeSearch } from '../normalize-search.js';

// An empty form field arrives as "?maxPrice=" and means "no filter", not 0.
const toNumber = ({ value }: TransformFnParams): unknown =>
  value === '' ? undefined : Number(value);

const toSearchText = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  return value.trim() === '' ? undefined : normalizeSearch(value);
};

export class SearchHotelsQuery {
  @ApiPropertyOptional({
    example: 'Đà Nẵng',
    description: 'Tên thành phố, có dấu hay không dấu đều được',
  })
  @IsOptional()
  @Transform(toSearchText)
  @IsString()
  @IsNotEmpty()
  city?: string;

  @ApiPropertyOptional({ example: 500000, description: 'VND mỗi đêm' })
  @IsOptional()
  @Transform(toNumber)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  minPrice?: number;

  @ApiPropertyOptional({
    example: 1000000,
    description: 'VND mỗi đêm, tính cả giá bằng đúng mức này',
  })
  @IsOptional()
  @Transform(toNumber)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  maxPrice?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Transform(toNumber)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}
