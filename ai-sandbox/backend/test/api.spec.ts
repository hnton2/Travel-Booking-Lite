import { it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "node:crypto";
import { getModelToken, getConnectionToken } from "@nestjs/mongoose";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { seedHotels } from "../src/database/seeds/hotels";
import { Hotel } from "../src/modules/hotels/schemas/hotel";
let app: INestApplication;
beforeAll(async () => {
  const db = "test_" + randomUUID().replaceAll("-", "");
  process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/" + db;
  const { createApp } = await import("../src/app");
  app = await createApp();
  await app.init();
  await seedHotels(app.get(getModelToken(Hotel.name)));
  await seedHotels(app.get(getModelToken(Hotel.name)));
});
afterAll(async () => {
  if (app) {
    await app.get(getConnectionToken()).dropDatabase();
    await app.close();
  }
});
it("filters seeded hotels and reports missing IDs", async () => {
  const api = request(app.getHttpServer());
  await api.get("/api/health").expect(200);
  expect((await api.get("/api/hotels")).body).toHaveLength(6);
  expect(
    (await api.get("/api/hotels?city=da%20nang&maxPrice=1000000")).body,
  ).toHaveLength(1);
  await api.get("/api/hotels/missing").expect(404);
  await api.get("/api/hotels?minPrice=-1").expect(400);
});
it("validates stays and handles concurrent retries", async () => {
  const key = randomUUID();
  const body = {
    hotelId: "HT-001",
    guestName: "Test",
    guestEmail: "guest@example.com",
    checkIn: "2099-01-01",
    checkOut: "2099-01-03",
  };
  const book = (patch = {}) =>
    request(app.getHttpServer())
      .post("/api/bookings")
      .set("Idempotency-Key", key)
      .send({ ...body, ...patch });
  await book({ checkOut: body.checkIn }).expect(400);
  await book({ checkIn: "2098-02-31" }).expect(400);
  await book({ totalPrice: 1 }).expect(400);
  const [a, b] = await Promise.all([book().expect(201), book().expect(201)]);
  expect(a.body).toEqual(b.body);
  expect(a.body.totalPrice).toBe(1900000);
  await book({ guestName: "Other" }).expect(409);
});
