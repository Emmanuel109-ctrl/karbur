import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators';
import { AdminService } from './admin.service';
import {
  AgentCreateDto,
  StationCreateDto,
  StationUpdateDto,
  UpdateRefundRequestDto,
  UserCreateDto,
  UserUpdateDto,
} from './dto';

/**
 * Deux niveaux d'administration :
 * - ADMIN (super administrateur) : voit tout le reseau, cree les stations,
 *   les administrateurs de station et les comptes utilisateurs ;
 * - STATION_ADMIN (administrateur de station) : ne voit et ne gere que sa
 *   station (agents, reservations, transactions, clients, remboursements de ses
 *   clients, statistiques).
 */
@Roles('ADMIN', 'STATION_ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stations')
  listStations(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listStations(user, query);
  }

  @Roles('ADMIN')
  @Post('stations')
  createStation(@CurrentUser() user: any, @Body() dto: StationCreateDto) {
    return this.admin.createStation(user, dto);
  }

  @Patch('stations/:stationId')
  updateStation(@CurrentUser() user: any, @Param('stationId') stationId: string, @Body() dto: StationUpdateDto) {
    return this.admin.updateStation(user, stationId, dto);
  }

  @Get('agents')
  listAgents(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listAgents(user, query);
  }

  @Post('agents')
  createAgent(@CurrentUser() user: any, @Body() dto: AgentCreateDto) {
    return this.admin.createAgent(user, dto);
  }

  @Get('reservations')
  listReservations(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listReservations(user, query);
  }

  @Get('transactions')
  listTransactions(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listTransactions(user, query);
  }

  @Get('refund-requests')
  listRefundRequests(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listRefundRequests(user, query);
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
  stats(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.stats(user, query);
  }

  @Roles('ADMIN')
  @Get('audit')
  audit(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.auditList(user, query);
  }

  // ---------------------------------------------------------------- Utilisateurs

  @Get('users')
  listUsers(@CurrentUser() user: any, @Query() query: any) {
    return this.admin.listUsers(user, query);
  }

  @Get('users/:userId')
  getUser(@CurrentUser() user: any, @Param('userId') userId: string) {
    return this.admin.getUser(user, userId);
  }

  @Roles('ADMIN')
  @Post('users')
  createUser(@CurrentUser() user: any, @Body() dto: UserCreateDto) {
    return this.admin.createUser(user, dto);
  }

  @Patch('users/:userId')
  updateUser(@CurrentUser() user: any, @Param('userId') userId: string, @Body() dto: UserUpdateDto) {
    return this.admin.updateUser(user, userId, dto);
  }
}
