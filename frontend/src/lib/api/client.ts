import "server-only";
import createClient from "openapi-fetch";
import type { paths } from "./schema";

const TIMEOUT_MS = 10_000;

/** API_URL ends in /api, as in the MCP server; the generated paths already include /api. */
function apiOrigin(): string {
  const url = process.env.API_URL ?? "http://localhost:3000/api";
  return url.replace(/\/+$/, "").replace(/\/api$/, "");
}

export const api = createClient<paths>({
  baseUrl: apiOrigin(),
  fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
});
