import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators';
import { WalletService } from './wallet.service';
import { RefundRequestDto } from './dto';

@Controller('wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get()
  getWallet(@CurrentUser() user: any) {
    return this.wallet.getWallet(user.sub);
  }

  @Get('transactions')
  listTransactions(@CurrentUser() user: any, @Query() query: any) {
    return this.wallet.listTransactions(user.sub, query);
  }

  @Post('refund-requests')
  requestRefund(@CurrentUser() user: any, @Body() dto: RefundRequestDto) {
    return this.wallet.requestRefund(user.sub, dto);
  }
}
