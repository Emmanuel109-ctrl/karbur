import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { apiError } from '../common/api-error';
import { haversineKm, pageMeta, parsePaging } from '../common/pagination';
import { mapStation, mapStationProduct } from '../common/mappers';
import { AvailabilityUpdateDto } from './dto';

const STATION_INCLUDE = { products: { include: { product: true }, orderBy: { product: { name: 'asc' as const } } } };

@Injectable()
export class StationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async list(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = { isActive: true };

    if (query.city) where.city = { contains: String(query.city) };
    if (query.q) {
      where.OR = [
        { name: { contains: String(query.q) } },
        { district: { contains: String(query.q) } },
        { address: { contains: String(query.q) } },
        { brand: { contains: String(query.q) } },
      ];
    }
    if (query.productId) where.products = { some: { productId: String(query.productId) } };

    const stations = await this.prisma.station.findMany({ where, include: STATION_INCLUDE });

    const lat = query.lat !== undefined && query.lat !== '' ? Number(query.lat) : null;
    const lng = query.lng !== undefined && query.lng !== '' ? Number(query.lng) : null;
    const hasPosition = lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng);
    const rawRadius = query.radius !== undefined && query.radius !== '' ? Number(query.radius) : 10;
    // Un rayon de 0 (ou "all") signifie « sans limite de distance » : les stations sont
    // alors toutes renvoyees, triees par distance si une position est fournie.
    const unlimitedRadius = rawRadius === 0 || query.radius === 'all';
    const radius = Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 10;

    let items = stations.map((station) => {
      if (!hasPosition) return mapStation(station);
      const distance = Math.round(haversineKm(lat, lng, station.latitude, station.longitude) * 10) / 10;
      return mapStation(station, distance);
    });

    if (hasPosition) {
      if (!unlimitedRadius) {
        items = items.filter((station) => station.distanceKm !== null && station.distanceKm <= radius);
      }
      items.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    } else {
      items.sort((a, b) => a.name.localeCompare(b.name));
    }

    return { data: items.slice(skip, skip + limit), meta: pageMeta(page, limit, items.length) };
  }

  async getOne(stationId: string) {
    const station = await this.prisma.station.findUnique({
      where: { id: stationId },
      include: STATION_INCLUDE,
    });
    if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');
    return mapStation(station);
  }

  async listProducts(stationId: string) {
    const station = await this.prisma.station.findUnique({ where: { id: stationId } });
    if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');

    const products = await this.prisma.stationProduct.findMany({
      where: { stationId },
      include: { product: true },
      orderBy: { product: { name: 'asc' } },
    });
    return { data: products.map(mapStationProduct) };
  }

  async updateStationProduct(actor: any, stationId: string, productId: string, dto: AvailabilityUpdateDto) {
    if ((actor.role === 'AGENT' || actor.role === 'STATION_ADMIN') && actor.stationId !== stationId) {
      throw apiError(403, 'FORBIDDEN', "Vous ne pouvez modifier que les produits de votre station.");
    }

    const existing = await this.prisma.stationProduct.findUnique({
      where: { stationId_productId: { stationId, productId } },
    });
    if (!existing) throw apiError(404, 'STATION_PRODUCT_NOT_FOUND', 'Produit introuvable dans cette station.');

    const data: Record<string, unknown> = { available: dto.available };
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.availableLiters !== undefined) data.availableLiters = dto.availableLiters;

    const updated = await this.prisma.stationProduct.update({
      where: { stationId_productId: { stationId, productId } },
      data,
      include: { product: true },
    });

    await this.prisma.audit(actor, 'AVAILABILITY_UPDATE', 'StationProduct', updated.id, {
      stationId,
      productId,
      ...data,
    });

    return mapStationProduct(updated);
  }

  async publicStations(query: any) {
    const where: any = { isActive: true };
    if (query.city) where.city = { contains: String(query.city) };
    if (query.productId) where.products = { some: { productId: String(query.productId) } };

    const stations = await this.prisma.station.findMany({
      where,
      include: { products: { include: { product: true }, orderBy: { product: { name: 'asc' } } } },
      orderBy: { name: 'asc' },
    });

    return {
      data: stations.map((station) => ({
        id: station.id,
        name: station.name,
        city: station.city,
        latitude: station.latitude,
        longitude: station.longitude,
        products: station.products.map((item) => ({
          name: item.product.name,
          price: item.price,
          available: item.available,
        })),
      })),
    };
  }
}
