// Only what worker.ts needs. The full Workers types clash with @types/node.
declare module 'cloudflare:node' {
  import type { Server } from 'node:http';
  export function httpServerHandler(server: Server): unknown;
}
