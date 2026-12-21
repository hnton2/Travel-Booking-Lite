import { HttpStatus, ValidationPipe } from '@nestjs/common';
import { AppException } from './app.exception.js';

export function createValidationPipe() {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    // A mistyped filter must fail loudly instead of being silently ignored.
    forbidNonWhitelisted: true,
    exceptionFactory: (errors) =>
      new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Dữ liệu gửi lên không hợp lệ, xem details.',
        errors.flatMap((error) => Object.values(error.constraints ?? {})),
      ),
  });
}
