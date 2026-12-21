import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * An error the client is expected to handle. `code` is part of the API
 * contract; `message` should say what went wrong and what to do next, because
 * an LLM will read it too.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly details?: string[],
  ) {
    super(message, status);
  }
}
