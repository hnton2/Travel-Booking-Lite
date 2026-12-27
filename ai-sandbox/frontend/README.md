# Roam web

Run `npm ci` and `npm run dev` here. Open http://localhost:5173. Set `VITE_API_URL` in `.env` to override the default http://localhost:4000/api. Allow the browser origin in the API configuration.

Organize features under `src/features/`, expose each through its index, and compose them in `src/app/`. The `@/` alias resolves to `src/`. Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build`. Deploy `dist/` with a fallback to `index.html` for client-side routes.

The hotels are fictional. Illustrative Unsplash images in filename order from stay-0 through stay-6 are [0](https://images.unsplash.com/photo-1571896349842-33c89424de2d), [1](https://images.unsplash.com/photo-1542314831-068cd1dbfeeb), [2](https://images.unsplash.com/photo-1611892440504-42a792e24d32), [3](https://images.unsplash.com/photo-1566073771259-6a8506099945), [4](https://images.unsplash.com/photo-1564507592333-c60657eea523), [5](https://images.unsplash.com/photo-1445019980597-93fa8acb246c), [6](https://images.unsplash.com/photo-1540541338287-41700207dee6).
