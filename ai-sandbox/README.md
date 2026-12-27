# Roam · Vietnam stays

This sandbox contains two standalone TypeScript projects. Use Node.js 22.13+ or 24, npm, and Docker Compose. Run the following from `ai-sandbox/`.

```sh
docker compose up -d
cd backend
npm ci
npm run seed
npm run start:dev
```

In another terminal starting in `ai-sandbox/`, run the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open [Roam](http://localhost:5173), [API health](http://localhost:4000/api/health), or [Swagger](http://localhost:4000/docs). The defaults work without env files. Copy either project's `.env.example` to its own `.env` for custom settings.

Try Da Nang with a ₫1,000,000 budget, open Palm Cove Resort, and book future dates with sample guest details. Reservations persist in the local MongoDB volume. Saved hotels stay in the browser. Run `docker compose down` here to stop MongoDB while keeping its volume.

The demo records guest reservations without account authentication, availability checks or payments. Use fictional guest details. See [API setup](backend/README.md), [React setup](frontend/README.md), and [contributor guidelines](AGENTS.md).
