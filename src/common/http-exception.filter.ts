import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { Response } from 'express';

const DEFAULT_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
  500: 'INTERNAL_ERROR',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse() as any;

      if (body && typeof body === 'object' && typeof body.code === 'string') {
        return response.status(status).json(body);
      }

      const rawMessage = typeof body === 'string' ? body : body?.message ?? exception.message;
      const isValidation = Array.isArray(rawMessage);

      return response.status(status).json({
        code: isValidation ? 'VALIDATION_ERROR' : DEFAULT_CODES[status] ?? 'ERROR',
        message: isValidation ? 'Donnees invalides.' : rawMessage,
        details: isValidation ? rawMessage : [],
      });
    }

    console.error(exception);
    return response.status(500).json({
      code: 'INTERNAL_ERROR',
      message: 'Erreur interne du serveur.',
      details: [],
    });
  }
}
