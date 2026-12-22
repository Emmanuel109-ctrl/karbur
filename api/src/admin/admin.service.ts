import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { apiError } from '../common/api-error';
import { mapReservation, mapStation } from '../common/mappers';
import { pageMeta, parsePaging } from '../common/pagination';
import {
  AgentCreateDto,
  StationCreateDto,
  StationUpdateDto,
  UpdateRefundRequestDto,
  UserCreateDto,
  UserUpdateDto,
} from './dto';

const STATION_INCLUDE = { products: { include: { product: true }, orderBy: { product: { name: 'asc' as const } } } };
const RESERVATION_INCLUDE = { station: true, product: true };
const USER_INCLUDE = {
  station: { select: { id: true, name: true, city: true } },
  wallet: { select: { balance: true } },
  _count: { select: { reservations: true } },
};

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wallet: WalletService,
  ) {}

  /**
   * Portee du compte connecte :
   * - ADMIN (super administrateur) : aucune restriction (null) ;
   * - STATION_ADMIN : uniquement sa station.
   */
  private stationScope(actor: any): string | null {
    if (actor?.role === 'STATION_ADMIN') {
      if (!actor.stationId) {
        throw apiError(403, 'FORBIDDEN', 'Aucune station n’est associée à ce compte.');
      }
      return actor.stationId;
    }
    return null;
  }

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

  private mapUser(user: any) {
    return {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      email: user.email ?? null,
      role: user.role,
      vehicleType: user.vehicleType ?? null,
      vehicleLabel: user.vehicleLabel ?? null,
      isActive: user.isActive,
      stationId: user.stationId ?? null,
      stationName: user.station?.name ?? null,
      stationCity: user.station?.city ?? null,
      walletBalance: user.wallet?.balance ?? 0,
      reservationsCount: user._count?.reservations ?? 0,
      createdAt: user.createdAt,
    };
  }

  // ------------------------------------------------------------------ Stations

  async listStations(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const { page, limit, skip } = parsePaging(query);
    const where: any = scope ? { id: scope } : {};
    const [stations, total] = await this.prisma.$transaction([
      this.prisma.station.findMany({
        where,
        include: STATION_INCLUDE,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      this.prisma.station.count({ where }),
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
    const scope = this.stationScope(actor);
    if (scope && scope !== stationId) {
      throw apiError(403, 'FORBIDDEN', 'Vous ne pouvez modifier que votre station.');
    }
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

  // -------------------------------------------------------------------- Agents

  async createAgent(actor: any, dto: AgentCreateDto) {
    const scope = this.stationScope(actor);
    if (!scope) {
      throw apiError(403, 'FORBIDDEN', 'Les agents sont créés par l’administrateur de leur station.');
    }
    if (dto.stationId !== scope) {
      throw apiError(403, 'FORBIDDEN', 'Vous ne pouvez créer que des agents de votre station.');
    }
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

  async listAgents(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const { page, limit, skip } = parsePaging(query);
    const where: any = { role: 'AGENT' };
    if (scope) where.stationId = scope;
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
        isActive: agent.isActive,
        createdAt: agent.createdAt,
      })),
      meta: pageMeta(page, limit, total),
    };
  }

  // -------------------------------------------------------------- Reservations

  async listReservations(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (scope) where.stationId = scope;
    else if (query.stationId) where.stationId = String(query.stationId);
    if (query.status) where.status = String(query.status);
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

  async listTransactions(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (scope) where.reservation = { stationId: scope };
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

  // ---------------------------------------------------------------- Remboursements

  async listRefundRequests(_actor: any, query: any) {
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

  // --------------------------------------------------------------- Statistiques

  async stats(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const createdAt = this.dateRange(query.from, query.to);
    const baseWhere: any = { ...(createdAt ? { createdAt } : {}), ...(scope ? { stationId: scope } : {}) };

    const [reservations, completed, expired, revenue, penalties, activeStations, clients] = await Promise.all([
      this.prisma.reservation.count({ where: baseWhere }),
      this.prisma.reservation.count({ where: { ...baseWhere, status: 'COMPLETED' } }),
      this.prisma.reservation.count({ where: { ...baseWhere, status: 'EXPIRED' } }),
      this.prisma.reservation.aggregate({ _sum: { totalAmount: true }, where: { ...baseWhere, status: 'COMPLETED' } }),
      this.prisma.reservation.aggregate({ _sum: { penaltyAmount: true }, where: { ...baseWhere, status: 'EXPIRED' } }),
      scope
        ? this.prisma.station.count({ where: { id: scope, isActive: true } })
        : this.prisma.station.count({ where: { isActive: true } }),
      scope
        ? this.prisma.user.count({ where: { role: 'CLIENT', reservations: { some: { stationId: scope } } } })
        : this.prisma.user.count({ where: { role: 'CLIENT' } }),
    ]);

    const finished = completed + expired;
    return {
      from: query.from ?? null,
      to: query.to ?? null,
      scope: scope ? 'STATION' : 'NETWORK',
      reservations,
      completed,
      expired,
      revenue: revenue._sum.totalAmount ?? 0,
      penalties: penalties._sum.penaltyAmount ?? 0,
      noShowRate: finished ? Math.round((expired / finished) * 100) / 100 : 0,
      activeStations,
      clients,
    };
  }

  // -------------------------------------------------------------------- Audit

  async auditList(_actor: any, query: any) {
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

  // ------------------------------------------------------------- Utilisateurs

  async listUsers(actor: any, query: any) {
    const scope = this.stationScope(actor);
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (scope) {
      // Un administrateur de station ne voit que les clients ayant reserve chez lui.
      where.role = 'CLIENT';
      where.reservations = { some: { stationId: scope } };
    } else {
      if (query.role) where.role = String(query.role);
      if (query.stationId) where.stationId = String(query.stationId);
    }
    if (query.status === 'active') where.isActive = true;
    else if (query.status === 'inactive') where.isActive = false;
    if (query.q) {
      const q = String(query.q);
      where.OR = [
        { fullName: { contains: q } },
        { phone: { contains: q } },
        { email: { contains: q } },
      ];
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { data: users.map((user) => this.mapUser(user)), meta: pageMeta(page, limit, total) };
  }

  async getUser(actor: any, userId: string) {
    const scope = this.stationScope(actor);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: USER_INCLUDE });
    if (!user) throw apiError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
    if (scope) {
      if (user.role !== 'CLIENT') throw apiError(403, 'FORBIDDEN', 'Vous ne pouvez consulter que les clients de votre station.');
      const linked = await this.prisma.reservation.count({ where: { userId, stationId: scope } });
      if (!linked) throw apiError(403, 'FORBIDDEN', 'Ce client n’a aucune réservation dans votre station.');
    }

    const reservationWhere = { userId, ...(scope ? { stationId: scope } : {}) };
    const [spent, recent, last] = await Promise.all([
      this.prisma.reservation.aggregate({ _sum: { totalAmount: true }, where: { ...reservationWhere, status: 'COMPLETED' } }),
      this.prisma.reservation.findMany({
        where: reservationWhere,
        include: RESERVATION_INCLUDE,
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.reservation.findFirst({ where: reservationWhere, orderBy: { createdAt: 'desc' } }),
    ]);

    return {
      ...this.mapUser(user),
      totalSpent: spent._sum.totalAmount ?? 0,
      lastActivityAt: last?.createdAt ?? null,
      recentReservations: recent.map(mapReservation),
    };
  }

  async createUser(actor: any, dto: UserCreateDto) {
    const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existing) throw apiError(409, 'PHONE_ALREADY_USED', 'Ce numero est deja inscrit.');

    if (dto.role === 'STATION_ADMIN') {
      if (!dto.stationId) {
        throw apiError(400, 'STATION_REQUIRED', 'Choisissez la station de cet administrateur.');
      }
      const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
      if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');
    }

    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        fullName: dto.fullName,
        email: dto.email ?? null,
        vehicleType: dto.vehicleType ?? null,
        vehicleLabel: dto.vehicleLabel?.trim() || null,
        passwordHash: bcrypt.hashSync(dto.password || 'Passer123', 10),
        role: dto.role,
        stationId: dto.role === 'STATION_ADMIN' ? dto.stationId : null,
        ...(dto.role === 'CLIENT' ? { wallet: { create: { balance: 0 } } } : {}),
      },
      include: USER_INCLUDE,
    });
    await this.prisma.audit(
      actor,
      dto.role === 'STATION_ADMIN' ? 'STATION_ADMIN_CREATE' : 'USER_CREATE',
      'User',
      user.id,
      { role: user.role, stationId: user.stationId },
    );
    return this.mapUser(user);
  }

  async updateUser(actor: any, userId: string, dto: UserUpdateDto) {
    const scope = this.stationScope(actor);
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target) throw apiError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');

    if (scope) {
      if (target.role !== 'CLIENT') {
        throw apiError(403, 'FORBIDDEN', 'Vous ne pouvez gérer que les clients de votre station.');
      }
      const linked = await this.prisma.reservation.count({ where: { userId, stationId: scope } });
      if (!linked) throw apiError(403, 'FORBIDDEN', 'Ce client n’a aucune réservation dans votre station.');
      if (dto.stationId !== undefined || dto.password !== undefined) {
        throw apiError(403, 'FORBIDDEN', 'Action réservée au super administrateur.');
      }
    }

    const data: Record<string, unknown> = {};
    if (dto.fullName !== undefined) data.fullName = dto.fullName;
    if (dto.email !== undefined) data.email = dto.email || null;
    if (dto.vehicleType !== undefined) data.vehicleType = dto.vehicleType || null;
    if (dto.vehicleLabel !== undefined) {
      data.vehicleLabel = dto.vehicleLabel?.trim() || null;
      data.vehicle = dto.vehicleLabel?.trim() || null;
    }
    if (dto.vehicleType !== undefined && dto.vehicleType === null && dto.vehicleLabel === undefined) {
      data.vehicle = null;
    }
    if (dto.password !== undefined) data.passwordHash = bcrypt.hashSync(dto.password, 10);
    if (dto.isActive !== undefined) {
      if (userId === actor.sub && !dto.isActive) {
        throw apiError(400, 'INVALID_ACTION', 'Vous ne pouvez pas désactiver votre propre compte.');
      }
      if (target.role === 'ADMIN' && !dto.isActive) {
        const activeAdmins = await this.prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
        if (activeAdmins <= 1) {
          throw apiError(400, 'INVALID_ACTION', 'Impossible de désactiver le dernier super administrateur.');
        }
      }
      data.isActive = dto.isActive;
    }
    if (dto.stationId !== undefined) {
      if (target.role === 'CLIENT') {
        throw apiError(400, 'INVALID_ACTION', 'Un client n’est pas rattaché à une station.');
      }
      const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
      if (!station) throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable.');
      data.stationId = dto.stationId;
    }

    const user = await this.prisma.user.update({ where: { id: userId }, data, include: USER_INCLUDE });
    await this.prisma.audit(actor, 'USER_UPDATE', 'User', user.id, {
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.password ? { passwordReset: true } : {}),
      ...(dto.stationId ? { stationId: dto.stationId } : {}),
    });
    return this.mapUser(user);
  }
}
