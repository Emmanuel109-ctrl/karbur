import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { CurrentUser, Public } from '../common/decorators';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto, PaymentWebhookDto } from './dto';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  create(
    @CurrentUser() user: any,
    @Body() dto: CreatePaymentDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.payments.create(user, dto, idempotencyKey);
  }

  @Public()
  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Headers('x-signature') signature: string,
    @Req() request: RawBodyRequest<Request>,
    @Body() dto: PaymentWebhookDto,
  ) {
    const rawBody = request.rawBody ? request.rawBody.toString('utf8') : JSON.stringify(request.body);
    return this.payments.handleWebhook(signature, rawBody, dto);
  }

  @Get(':paymentId')
  getOne(@CurrentUser() user: any, @Param('paymentId') paymentId: string) {
    return this.payments.getOne(user, paymentId);
  }
}
