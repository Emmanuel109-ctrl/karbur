import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { apiError } from '../common/api-error';
import { mapReservation, mapStation } from '../common/mappers';
import { pageMeta, parsePaging } from '../common/pagination';
import { AgentCreateDto, StationCreateDto, StationUpdateDto, UpdateRefundRequestDto } from './dto';

const STATION_INCLUDE = { products: { include: { product: true }, orderBy: { product: { name: 'asc' as const } } } };
const RESERVATION_INCLUDE = { station: true, product: true };

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
  ) {}

  private dateRange(from?: string, to?: string) {
    const range: any = {};
    if (from) {
      const date = new Date(from);
      if (Number.isNaN(date.getTime())) throw apiError(400, 'INVALID_DATE', 'Date de debut invalide.');
      range.gte = date;
    }
    if (to) {
      const date = new Date(to);
      if (Number.isNaN(date.getTime())) throw apiError(400, 'INVALID_DATE', 'Date de fin invalide.');
      range.lte = date;
    }
    return Object.keys(range).length ? range : undefined;
  }

  async listStations(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const [stations, total] = await this.prisma.$transaction([
      this.prisma.station.findMany({
        include: STATION_INCLUDE,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.station.count(),
    ]);
    return { data: stations.map((station) => mapStation(station)), meta: pageMeta(page, limit, total) };
  }

  async createStation(actor: any, dto: StationCreateDto) {
    // Chaque nouvelle station recoit le catalogue complet des produits :
    // desactives et sans stock au depart, l'agent ou l'admin les active ensuite.
    const catalog = await this.prisma.product.findMany({ orderBy: { name: 'asc' } });
    const station = await this.prisma.station.create({
      data: {
        name: dto.name,
        brand: dto.brand ?? null,
        address: dto.address,
        city: dto.city,
        district: dto.district ?? null,
        latitude: dto.latitude,
        longitude: dto.longitude,
        phone: dto.phone ?? null,
        openingHours: dto.openingHours ?? null,
        services: JSON.stringify(dto.services ?? []),
        isActive: dto.isActive ?? true,
        products: {
          create: catalog.map((product) => ({
            productId: product.id,
            price: product.currentPrice,
            available: false,
            availableLiters: 0,
          })),
        },
      },
      include: STATION_INCLUDE,
    });
    await this.prisma.audit(actor, 'STATION_CREATE', 'Station', station.id, { name: station.name });
    return mapStation(station);
  }

  async updateStation(actor: any, stationId: string, dto: StationUpdateDto) {
    const existing = await this.prisma.station.findUnique({ where: { id: stationId } });
    if (!existing) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');

    const data: Record<string, unknown> = {};
    for (const key of ['name', 'brand', 'address', 'city', 'district', 'latitude', 'longitude', 'phone', 'openingHours', 'isActive'] as const) {
      if (dto[key] !== undefined) data[key] = dto[key];
    }
    if (dto.services !== undefined) data.services = JSON.stringify(dto.services);

    const station = await this.prisma.station.update({
      where: { id: stationId },
      data,
      include: STATION_INCLUDE,
    });
    await this.prisma.audit(actor, 'STATION_UPDATE', 'Station', station.id, data);
    return mapStation(station);
  }

  async createAgent(actor: any, dto: AgentCreateDto) {
    const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');

    const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existing) throw apiError(409, 'PHONE_ALREADY_USED', 'Ce numero est deja inscrit.');

    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        fullName: dto.fullName,
        passwordHash: bcrypt.hashSync(dto.password || 'Passer123', 10),
        role: 'AGENT',
        stationId: dto.stationId,
      },
    });
    await this.prisma.audit(actor, 'AGENT_CREATE', 'User', user.id, { stationId: dto.stationId });
    const { passwordHash, ...safe } = user;
    return safe;
  }

  async listAgents(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = { role: 'AGENT' };
    if (query.q) {
      where.OR = [
        { fullName: { contains: String(query.q) } },
        { phone: { contains: String(query.q) } },
        { station: { is: { name: { contains: String(query.q) } } } },
      ];
    }
    const [agents, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: { station: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      data: agents.map((agent) => ({
        id: agent.id,
        fullName: agent.fullName,
        phone: agent.phone,
        stationId: agent.stationId,
        stationName: agent.station?.name ?? null,
        stationCity: agent.station?.city ?? null,
        createdAt: agent.createdAt,
      })),
      meta: pageMeta(page, limit, total),
    };
  }

  async listReservations(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (query.status) where.status = String(query.status);
    if (query.stationId) where.stationId = String(query.stationId);
    const createdAt = this.dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.reservation.findMany({
        where,
        include: RESERVATION_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
    ]);
    return { data: items.map(mapReservation), meta: pageMeta(page, limit, total) };
  }

  async listTransactions(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    const createdAt = this.dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        include: { reservation: { include: { station: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      data: items.map((payment) => ({
        id: payment.id,
        reservationId: payment.reservationId,
        reservationReference: payment.reservation?.reference ?? null,
        stationName: payment.reservation?.station?.name ?? null,
        amount: payment.amount,
        currency: payment.currency,
        provider: payment.provider,
        providerRef: payment.providerRef,
        status: payment.status,
        createdAt: payment.createdAt,
      })),
      meta: pageMeta(page, limit, total),
    };
  }

  async listRefundRequests(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (query.status) where.status = String(query.status);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.refundRequest.findMany({
        where,
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.refundRequest.count({ where }),
    ]);

    return {
      data: items.map((request) => ({
        id: request.id,
        amount: request.amount,
        phoneNumber: request.phoneNumber,
        status: request.status,
        createdAt: request.createdAt,
        processedAt: request.processedAt,
        userName: request.user?.fullName ?? null,
      })),
      meta: pageMeta(page, limit, total),
    };
  }

  async updateRefundRequest(actor: any, requestId: string, dto: UpdateRefundRequestDto) {
    const request = await this.prisma.refundRequest.findUnique({ where: { id: requestId } });
    if (!request) throw apiError(404, 'REFUND_REQUEST_NOT_FOUND', 'Demande de remboursement introuvable.');
    if (request.status !== 'PENDING') throw apiError(409, 'ALREADY_PROCESSED', 'Cette demande a deja ete traitee.');

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.refundRequest.updateMany({
        where: { id: request.id, status: 'PENDING' },
        data: { status: dto.status, processedAt: new Date() },
      });
      if (updated.count === 0) throw apiError(409, 'ALREADY_PROCESSED', 'Cette demande a deja ete traitee.');

      if (dto.status === 'REJECTED') {
        // Le montant avait ete debite a la creation de la demande : on le restitue au wallet.
        await this.wallet.creditInTx(
          tx,
          request.userId,
          request.amount,
          'CREDIT_REFUND',
          'Demande de remboursement refusee',
        );
      }
    });

    await this.prisma.audit(actor, 'REFUND_REQUEST_UPDATE', 'RefundRequest', request.id, { status: dto.status });
    const updated = await this.prisma.refundRequest.findUnique({ where: { id: request.id }, include: { user: true } });
    return {
      id: updated.id,
      amount: updated.amount,
      phoneNumber: updated.phoneNumber,
      status: updated.status,
      createdAt: updated.createdAt,
      processedAt: updated.processedAt,
      userName: updated.user?.fullName ?? null,
    };
  }

  async stats(query: any) {
    const createdAt = this.dateRange(query.from, query.to);
    const baseWhere: any = createdAt ? { createdAt } : {};

    const [reservations, completed, expired, revenue, penalties, activeStations] = await Promise.all([
      this.prisma.reservation.count({ where: baseWhere }),
      this.prisma.reservation.count({ where: { ...baseWhere, status: 'COMPLETED' } }),
      this.prisma.reservation.count({ where: { ...baseWhere, status: 'EXPIRED' } }),
      this.prisma.reservation.aggregate({ _sum: { totalAmount: true }, where: { ...baseWhere, status: 'COMPLETED' } }),
      this.prisma.reservation.aggregate({ _sum: { penaltyAmount: true }, where: { ...baseWhere, status: 'EXPIRED' } }),
      this.prisma.station.count({ where: { isActive: true } }),
    ]);

    const finished = completed + expired;
    return {
      from: query.from ?? null,
      to: query.to ?? null,
      reservations,
      completed,
      expired,
      revenue: revenue._sum.totalAmount ?? 0,
      penalties: penalties._sum.penaltyAmount ?? 0,
      noShowRate: finished ? Math.round((expired / finished) * 100) / 100 : 0,
      activeStations,
    };
  }

  async auditList(query: any) {
    const { page, limit, skip } = parsePaging(query);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip, take: limit }),
      this.prisma.auditLog.count(),
    ]);
    return {
      data: items.map((entry) => ({
        id: entry.id,
        actorId: entry.actorId,
        actorName: entry.actorName,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId,
        createdAt: entry.createdAt,
      })),
      meta: pageMeta(page, limit, total),
    };
  }
}
