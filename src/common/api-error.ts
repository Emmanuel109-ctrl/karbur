import { HttpException } from '@nestjs/common';

export function apiError(status: number, code: string, message: string, details?: unknown) {
  return new HttpException({ code, message, details: details ?? [] }, status);
}
