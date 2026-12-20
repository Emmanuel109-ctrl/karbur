import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators';
import { AdminService } from './admin.service';
import { AgentCreateDto, StationCreateDto, StationUpdateDto, UpdateRefundRequestDto } from './dto';

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stations')
  listStations(@Query() query: any) {
    return this.admin.listStations(query);
  }

  @Post('stations')
  createStation(@CurrentUser() user: any, @Body() dto: StationCreateDto) {
    return this.admin.createStation(user, dto);
  }

  @Patch('stations/:stationId')
  updateStation(@CurrentUser() user: any, @Param('stationId') stationId: string, @Body() dto: StationUpdateDto) {
    return this.admin.updateStation(user, stationId, dto);
  }

  @Get('agents')
  listAgents(@Query() query: any) {
    return this.admin.listAgents(query);
  }

  @Post('agents')
  createAgent(@CurrentUser() user: any, @Body() dto: AgentCreateDto) {
    return this.admin.createAgent(user, dto);
  }

  @Get('reservations')
  listReservations(@Query() query: any) {
    return this.admin.listReservations(query);
  }

  @Get('transactions')
  listTransactions(@Query() query: any) {
    return this.admin.listTransactions(query);
  }

  @Get('refund-requests')
  listRefundRequests(@Query() query: any) {
    return this.admin.listRefundRequests(query);
  }

  @Patch('refund-requests/:refundRequestId')
  updateRefundRequest(
    @CurrentUser() user: any,
    @Param('refundRequestId') refundRequestId: string,
    @Body() dto: UpdateRefundRequestDto,
  ) {
    return this.admin.updateRefundRequest(user, refundRequestId, dto);
  }

  @Get('stats')
  stats(@Query() query: any) {
    return this.admin.stats(query);
  }

  @Get('audit')
  audit(@Query() query: any) {
    return this.admin.auditList(query);
  }
}
