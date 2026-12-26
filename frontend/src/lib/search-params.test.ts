import { parseHotelSearch, SEARCH_LIMIT } from "./search-params";

describe("parseHotelSearch", () => {
  it("drops empty and malformed filters", () => {
    expect(parseHotelSearch({ city: "  ", minPrice: "", maxPrice: "abc" })).toEqual({ limit: SEARCH_LIMIT });
  });

  it("keeps valid filters", () => {
    expect(parseHotelSearch({ city: "Đà Nẵng", minPrice: "0", maxPrice: "1000000" })).toEqual({
      city: "Đà Nẵng",
      minPrice: 0,
      maxPrice: 1000000,
      limit: SEARCH_LIMIT,
    });
  });

  it("uses the first value of a repeated parameter", () => {
    expect(parseHotelSearch({ city: ["Hà Nội", "Huế"] }).city).toBe("Hà Nội");
  });
});
