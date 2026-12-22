import { Body, Controller, Get, Headers, Param, Put, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StationsService } from './stations.service';
import { AvailabilityUpdateDto } from './dto';
import { CurrentUser, Public, Roles } from '../common/decorators';
import { apiError } from '../common/api-error';

@Controller('stations')
export class StationsController {
  constructor(private readonly stations: StationsService) {}

  @Get()
  list(@Query() query: any) {
    return this.stations.list(query);
  }

  @Get(':stationId')
  getOne(@Param('stationId') stationId: string) {
    return this.stations.getOne(stationId);
  }

  @Get(':stationId/products')
  listProducts(@Param('stationId') stationId: string) {
    return this.stations.listProducts(stationId);
  }

  @Roles('AGENT', 'ADMIN', 'STATION_ADMIN')
  @Put(':stationId/products/:productId')
  updateProduct(
    @CurrentUser() user: any,
    @Param('stationId') stationId: string,
    @Param('productId') productId: string,
    @Body() dto: AvailabilityUpdateDto,
  ) {
    return this.stations.updateStationProduct(user, stationId, productId, dto);
  }
}

@Public()
@Controller('public')
export class PublicController {
  constructor(
    private readonly stations: StationsService,
    private readonly config: ConfigService,
  ) {}

  @Get('stations')
  list(@Headers('x-api-key') apiKey: string, @Query() query: any) {
    const expected = this.config.get('PUBLIC_API_KEY');
    if (!expected || apiKey !== expected) {
      throw apiError(401, 'UNAUTHORIZED', 'Cle API manquante ou invalide.');
    }
    return this.stations.publicStations(query);
  }
}
