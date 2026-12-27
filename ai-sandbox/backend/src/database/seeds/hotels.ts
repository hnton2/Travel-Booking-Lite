import { Model } from "mongoose";
import { Hotel } from "../../modules/hotels/schemas/hotel";
const stays: [string, string, number, number, string, string][] = [
  [
    "Palm Cove Resort",
    "Da Nang",
    950000,
    4.9,
    "Wake to the sound of the coast and swim beneath the palms, a short walk from My Khe Beach.",
    "Pool",
  ],
  [
    "Maison Lumière",
    "Hanoi",
    1250000,
    4.8,
    "A quiet retreat with a courtyard café and easy access to the Old Quarter.",
    "Café",
  ],
  [
    "The Linen House",
    "Hoi An",
    1450000,
    4.7,
    "Settle into a spacious suite near the lantern markets of the ancient town.",
    "Bikes",
  ],
  [
    "Azure Bay",
    "Da Nang",
    1890000,
    4.9,
    "Long afternoons by the pool meet breezy evenings on the coast.",
    "Pool",
  ],
  [
    "Indigo Palace",
    "Hanoi",
    2100000,
    4.8,
    "An elegant city base with attentive service and a rooftop dining room.",
    "Restaurant",
  ],
  [
    "Pine & Stone",
    "Da Lat",
    2350000,
    4.9,
    "A hillside escape among pine trees with breakfast on the terrace.",
    "Terrace",
  ],
];
export async function seedHotels(model: Model<Hotel>) {
  await model.init();
  for (const [
    i,
    [name, city, pricePerNight, rating, description, extra],
  ] of stays.entries()) {
    const id = "HT-00" + (i + 1);
    await model.updateOne(
      { id },
      {
        $set: {
          id,
          name,
          city,
          pricePerNight,
          rating,
          description,
          image: "/stay-" + i + ".jpg",
          amenities: ["Wi-Fi", "Breakfast", extra],
        },
      },
      { upsert: true },
    );
  }
}
