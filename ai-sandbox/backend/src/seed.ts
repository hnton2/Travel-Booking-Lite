import { NestFactory } from "@nestjs/core";
import { getModelToken } from "@nestjs/mongoose";
import { AppModule } from "./app.module";
import { Hotel } from "./modules/hotels/schemas/hotel";
import { seedHotels } from "./database/seeds/hotels";
async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    await seedHotels(app.get(getModelToken(Hotel.name)));
  } finally {
    await app.close();
  }
}
void seed();
