import { Type } from "class-transformer";
import { IsOptional, IsString, IsInt, Min, MaxLength } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
export class Search {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) city?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;
}
