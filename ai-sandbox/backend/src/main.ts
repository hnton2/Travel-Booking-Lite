import { ConfigService } from "@nestjs/config";
import { createApp } from "./app";
async function main() {
  const app = await createApp();
  app.enableShutdownHooks();
  await app.listen(app.get(ConfigService).getOrThrow<number>("PORT"));
}
void main();
