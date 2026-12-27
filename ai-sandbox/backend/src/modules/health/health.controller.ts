import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import { Connection } from "mongoose";
@Controller("health")
export class HealthController {
  constructor(@InjectConnection() private db: Connection) {}
  @Get() async check() {
    if (this.db.readyState !== 1 || !this.db.db)
      throw new ServiceUnavailableException();
    try {
      await this.db.db.admin().ping();
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
