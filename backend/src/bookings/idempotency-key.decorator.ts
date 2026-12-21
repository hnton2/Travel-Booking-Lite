import {
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import type { Request } from 'express';
import { AppException } from '../common/app.exception.js';

const VALID_KEY = /^[\x21-\x7e]{1,255}$/;

/** The Idempotency-Key header, which the client must send. */
export const IdempotencyKey = createParamDecorator(
  (_: unknown, context: ExecutionContext): string => {
    const key = context
      .switchToHttp()
      .getRequest<Request>()
      .header('idempotency-key');
    if (!key) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'IDEMPOTENCY_KEY_REQUIRED',
        'Thiếu header Idempotency-Key. Tạo một UUID cho mỗi lần đặt phòng và dùng lại đúng UUID đó khi gọi lại.',
      );
    }
    if (!VALID_KEY.test(key)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Header Idempotency-Key phải dài 1-255 ký tự ASCII và không có khoảng trắng.',
      );
    }
    return key;
  },
);
