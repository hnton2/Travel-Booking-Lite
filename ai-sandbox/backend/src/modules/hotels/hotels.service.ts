import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Hotel } from "./schemas/hotel";
import { Search } from "./dto/search";
@Injectable()
export class HotelsService {
  constructor(@InjectModel(Hotel.name) private hotels: Model<Hotel>) {}
  search({ city, minPrice = 0, maxPrice = Number.MAX_SAFE_INTEGER }: Search) {
    if (minPrice > maxPrice)
      throw new BadRequestException("Minimum exceeds maximum price");
    return this.hotels
      .find(
        {
          ...(city?.trim() ? { city: city.trim() } : {}),
          pricePerNight: { $gte: minPrice, $lte: maxPrice },
        },
        { _id: 0 },
      )
      .collation({ locale: "en", strength: 1 })
      .sort({ pricePerNight: 1 })
      .lean();
  }
  async get(id: string) {
    const hotel = await this.hotels.findOne({ id }, { _id: 0 }).lean();
    if (!hotel) throw new NotFoundException("Hotel not found");
    return hotel;
  }
}
