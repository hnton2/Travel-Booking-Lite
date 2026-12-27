import { Controller, Get, Param, Query } from "@nestjs/common";
import { Search } from "./dto/search";
import { HotelsService } from "./hotels.service";
@Controller("hotels")
export class HotelsController {
  constructor(private hotels: HotelsService) {}
  @Get() list(@Query() query: Search) {
    return this.hotels.search(query);
  }
  @Get(":id") detail(@Param("id") id: string) {
    return this.hotels.get(id);
  }
}
