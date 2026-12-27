# Roam API

Start MongoDB with `docker compose up -d` in the parent folder. Here, run `npm ci`, `npm run seed`, then `npm run start:dev`. Seeding upserts six hotels by ID and leaves bookings alone. Check [Swagger](http://localhost:4000/docs) for request fields.

Use `GET /api/hotels?city=Da%20Nang&maxPrice=1000000` or `GET /api/hotels/HT-001`. Send a fresh UUID v4 in the `Idempotency-Key` header for each new `POST /api/bookings`. Reuse it for identical retries. Dates follow Vietnam local time. Prices are whole VND.

Configure `MONGODB_URI`, `PORT`, and `CORS_ORIGIN` in `.env`. Only seed a database intended for sample data. Tests use a unique local database on port 27017 and remove it afterward.

Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`. Run compiled code with `npm start`.
