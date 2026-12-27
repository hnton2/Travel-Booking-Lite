# Repository Guidelines

## Project Structure

Work inside `ai-sandbox/`. The adjacent repository-level applications have separate stacks and instructions. Each sandbox project owns its dependencies, scripts, environment, and lockfile. Keep their only runtime connection the HTTP API.

NestJS modules live in `backend/src/modules/`. Keep controllers thin, validate input in DTOs, and place persistence rules in services and Mongoose schemas. Sample hotels live in `backend/src/database/seeds/`.

Organize React code by feature under `frontend/src/features/`. Each feature owns its pages, components, data access, types, and tests. Export its public interface through `index.ts`. Compose features in `src/app/`. Keep `src/shared/` domain-independent and static photos in `public/`. ESLint checks these import boundaries.

## Development and Checks

Run `docker compose up -d` here. Run `npm ci` separately in each project. In the backend, run `npm run seed` to refresh sample hotels and `npm run start:dev` to watch the API. In the frontend, run `npm run dev` for Vite.

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` in each affected project.

## Style and Testing

Use strict TypeScript, two-space indentation, and `npm run format` for Prettier. Use PascalCase React components, camelCase hooks starting with `use`, and Nest filenames such as `hotels.service.ts`.

Use Vitest throughout. Colocate React Testing Library tests as `*.test.tsx`. Put Supertest integration tests in `backend/test/*.spec.ts`. These use a temporary database on local MongoDB. Cover validation, failure paths, and booking retries. No minimum coverage threshold is configured.

## Commits and Pull Requests

History uses short, action-oriented English or Vietnamese subjects. Keep changes focused. Describe behavior and setup changes, link related issues, list checks run, and attach screenshots for visual changes. Keep secrets out of Git and browser-visible Vite variables.
