import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../common/decorators';
import { apiError } from '../common/api-error';
import { mapStation } from '../common/mappers';
import { pageMeta } from '../common/pagination';

export class FavoriteDto {
  @IsString()
  @IsNotEmpty()
  stationId: string;
}

export class ReportDto {
  @IsString()
  @IsNotEmpty()
  stationId: string;

  @IsIn(['PRICE', 'AVAILABILITY', 'OTHER'])
  type: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  message: string;
}

export class DeviceDto {
  @IsString()
  @IsNotEmpty()
  token: string;

  @IsIn(['ANDROID', 'IOS'])
  platform: string;
}

@Controller('favorites')
export class FavoritesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() user: any) {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId: user.sub },
      include: { station: { include: { products: { include: { product: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    const data = favorites.map((favorite) => mapStation(favorite.station));
    return { data, meta: pageMeta(1, Math.max(1, data.length), data.length) };
  }

  @Post()
  async add(@CurrentUser() user: any, @Body() dto: FavoriteDto) {
    const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');
    try {
      return await this.prisma.favorite.create({ data: { userId: user.sub, stationId: dto.stationId } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw apiError(409, 'ALREADY_FAVORITE', 'Station deja dans les favoris.');
      throw error;
    }
  }

  @Delete(':stationId')
  @HttpCode(204)
  async remove(@CurrentUser() user: any, @Param('stationId') stationId: string) {
    const deleted = await this.prisma.favorite.deleteMany({ where: { userId: user.sub, stationId } });
    if (deleted.count === 0) throw apiError(404, 'FAVORITE_NOT_FOUND', 'Favori introuvable.');
  }
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async create(@CurrentUser() user: any, @Body() dto: ReportDto) {
    const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');
    const report = await this.prisma.report.create({
      data: { userId: user.sub, stationId: dto.stationId, type: dto.type, message: dto.message },
    });
    return {
      id: report.id,
      stationId: report.stationId,
      type: report.type,
      message: report.message,
      status: report.status,
      createdAt: report.createdAt,
    };
  }
}

@Controller('devices')
export class DevicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async register(@CurrentUser() user: any, @Body() dto: DeviceDto) {
    const device = await this.prisma.device.upsert({
      where: { token: dto.token },
      create: { token: dto.token, platform: dto.platform, userId: user.sub },
      update: { platform: dto.platform, userId: user.sub },
    });
    return { id: device.id, token: device.token, platform: device.platform };
  }
}
