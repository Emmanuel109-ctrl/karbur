import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { apiError } from '../common/api-error';
import { mapReservation } from '../common/mappers';
import { pageMeta, parsePaging } from '../common/pagination';
import { CreateReservationDto, ValidateReservationDto } from './dto';

const INCLUDE = { station: true, product: true };
const CLIENT_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED'];

@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly wallet: WalletService,
  ) {}

  private graceMinutes() {
    return Number(this.config.get('GRACE_MINUTES') || 30);
  }

  private penaltyFor(totalAmount: number) {
    const rate = Number(this.config.get('PENALTY_RATE') || 0.1);
    const min = Number(this.config.get('PENALTY_MIN') || 500);
    const max = Number(this.config.get('PENALTY_MAX') || 3000);
    const raw = Math.max(min, Math.min(max, Math.round(totalAmount * rate)));
    return Math.min(totalAmount, raw);
  }

  private newReference() {
    const year = new Date().getFullYear();
    const suffix = Math.floor(100000 + Math.random() * 900000);
    return `RES-${year}-${suffix}`;
  }

  async create(user: any, dto: CreateReservationDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.reservation.findUnique({ where: { idempotencyKey }, include: INCLUDE });
      if (existing) return mapReservation(existing);
    }

    const now = new Date();
    const pickupAt = new Date(dto.pickupAt);
    if (Number.isNaN(pickupAt.getTime())) {
      throw apiError(422, 'INVALID_PICKUP_TIME', "Heure d'arrivee invalide.");
    }
    if (pickupAt.getTime() < now.getTime() - 60_000) {
      throw apiError(422, 'INVALID_PICKUP_TIME', "L'heure d'arrivee est deja passee.");
    }
    if (pickupAt.getTime() > now.getTime() + 7 * 24 * 3600 * 1000) {
      throw apiError(422, 'INVALID_PICKUP_TIME', "L'heure d'arrivee depasse 7 jours.");
    }

    const quantity = Number(dto.quantityLiters);

    const station = await this.prisma.station.findUnique({ where: { id: dto.stationId } });
    if (!station || !station.isActive) {
      throw apiError(404, 'STATION_NOT_FOUND', 'Station introuvable ou inactive.');
    }

    const maxActive = Number(this.config.get('MAX_ACTIVE_RESERVATIONS') || 2);
    const active = await this.prisma.reservation.count({
      where: { userId: user.sub, status: { in: CLIENT_STATUSES }, expiresAt: { gt: now } },
    });
    if (active >= maxActive) {
      throw apiError(409, 'TOO_MANY_ACTIVE_RESERVATIONS', `Vous avez deja ${maxActive} reservations en cours.`);
    }

    const stationProduct = await this.prisma.stationProduct.findUnique({
      where: { stationId_productId: { stationId: dto.stationId, productId: dto.productId } },
    });
    if (!stationProduct || !stationProduct.available || stationProduct.availableLiters <= 0) {
      throw apiError(422, 'PRODUCT_UNAVAILABLE', "Ce produit n'est pas disponible dans cette station.");
    }
    if (stationProduct.availableLiters < quantity) {
      throw apiError(422, 'INSUFFICIENT_QUANTITY', 'Quantite demandee superieure a la quantite disponible.');
    }

    const totalAmount = Math.round(stationProduct.price * quantity);
    const expiresAt = new Date(pickupAt.getTime() + this.graceMinutes() * 60_000);

    // Commission Karbur figee a la creation, comme le prix : le taux est celui de
    // la station a cet instant. Elle n'est acquise qu'au retrait valide (COMPLETED).
    const commissionRate = Number(station.commissionRate ?? 0);
    const commissionAmount = Math.round((totalAmount * commissionRate) / 100);
    const stationNetAmount = totalAmount - commissionAmount;

    // L'engin utilise pour le retrait est celui choisi sur la reservation ; a
    // defaut on reprend l'engin principal enregistre dans le profil du client.
    const client = await this.prisma.user.findUnique({
      where: { id: user.sub },
      select: { vehicleType: true, vehicleLabel: true },
    });
    const vehicleType = dto.vehicleType ?? client?.vehicleType ?? null;
    const vehicleLabel =
      dto.vehicleLabel !== undefined
        ? dto.vehicleLabel?.trim() || null
        : dto.vehicleType
          ? null
          : client?.vehicleLabel ?? null;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const decrement = await tx.stationProduct.updateMany({
          where: {
            stationId: dto.stationId,
            productId: dto.productId,
            availableLiters: { gte: quantity },
          },
          data: { availableLiters: { decrement: quantity } },
        });
        if (decrement.count === 0) {
          throw apiError(422, 'INSUFFICIENT_QUANTITY', 'Quantite demandee superieure a la quantite disponible.');
        }

        return tx.reservation.create({
          data: {
            reference: this.newReference(),
            userId: user.sub,
            stationId: dto.stationId,
            productId: dto.productId,
            quantityLiters: quantity,
            unitPrice: stationProduct.price,
            totalAmount,
            commissionRate,
            commissionAmount,
            stationNetAmount,
            status: 'PENDING_PAYMENT',
            pickupAt,
            expiresAt,
            vehicleType,
            vehicleLabel,
            idempotencyKey: idempotencyKey || null,
          },
          include: INCLUDE,
        });
      });

      await this.prisma.audit(user, 'RESERVATION_CREATE', 'Reservation', created.id, { totalAmount });
      return mapReservation(created);
    } catch (error) {
      if (error?.code === 'P2002' && idempotencyKey) {
        const existing = await this.prisma.reservation.findUnique({ where: { idempotencyKey }, include: INCLUDE });
        if (existing) return mapReservation(existing);
      }
      throw error;
    }
  }

  async list(user: any, query: any) {
    const { page, limit, skip } = parsePaging(query);
    const where: any = {};
    if (query.status) where.status = String(query.status);

    if (user.role === 'CLIENT') {
      where.userId = user.sub;
    } else if (user.role === 'AGENT') {
      // L'agent consulte uniquement les reservations de sa station.
      where.stationId = user.stationId;
    } else if (query.stationId) {
      where.stationId = String(query.stationId);
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.reservation.findMany({
        where,
        include: INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.reservation.count({ where }),
    ]);

    return { data: items.map(mapReservation), meta: pageMeta(page, limit, total) };
  }

  private async findAuthorized(user: any, id: string) {
    const reservation = await this.prisma.reservation.findUnique({ where: { id }, include: INCLUDE });
    if (!reservation) throw apiError(404, 'RESERVATION_NOT_FOUND', 'Reservation introuvable.');

    if (user.role === 'CLIENT' && reservation.userId !== user.sub) {
      throw apiError(404, 'RESERVATION_NOT_FOUND', 'Reservation introuvable.');
    }
    if (user.role === 'AGENT' && reservation.stationId !== user.stationId) {
      throw apiError(403, 'FORBIDDEN', "Cette reservation appartient a une autre station.");
    }
    return reservation;
  }

  async getOne(user: any, id: string) {
    return mapReservation(await this.findAuthorized(user, id));
  }

  async cancel(user: any, id: string, reason?: string) {
    const reservation = await this.findAuthorized(user, id);
    if (!CLIENT_STATUSES.includes(reservation.status)) {
      throw apiError(409, 'CANNOT_CANCEL', 'Cette reservation ne peut plus etre annulee.');
    }

    const now = new Date();
    if (reservation.status === 'CONFIRMED' && reservation.expiresAt < now) {
      throw apiError(409, 'RESERVATION_EXPIRED', 'La reservation a expire.');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.reservation.updateMany({
          where: { id: reservation.id, status: reservation.status },
          data: { status: 'CANCELLED' },
        });
        if (updated.count === 0) {
          throw apiError(409, 'CANNOT_CANCEL', 'La reservation a deja change de statut.');
        }

        await tx.stationProduct.updateMany({
          where: { stationId: reservation.stationId, productId: reservation.productId },
          data: { availableLiters: { increment: reservation.quantityLiters } },
        });

        if (reservation.status === 'CONFIRMED') {
          await this.wallet.creditInTx(
            tx,
            reservation.userId,
            reservation.totalAmount,
            'CREDIT_REFUND',
            'Annulation avant echeance',
            reservation.id,
          );
        }
      });
    } catch (error: any) {
      if (error?.code === 'P2034') {
        throw apiError(409, 'CANNOT_CANCEL', 'La reservation a change de statut, veuillez reessayer.');
      }
      throw error;
    }

    await this.prisma.audit(user, 'RESERVATION_CANCEL', 'Reservation', reservation.id, { reason: reason ?? null });
    return mapReservation(await this.prisma.reservation.findUnique({ where: { id: reservation.id }, include: INCLUDE }));
  }

  async validate(actor: any, id: string, dto: ValidateReservationDto) {
    const reservation = await this.findAuthorized(actor, id);

    if (reservation.status !== 'CONFIRMED') {
      throw apiError(409, 'RESERVATION_NOT_CONFIRMED', "La reservation n'est pas confirmee.");
    }
    if (reservation.expiresAt < new Date()) {
      throw apiError(409, 'RESERVATION_EXPIRED', 'La reservation a expire.');
    }
    if (!reservation.qrToken || reservation.qrToken !== dto.qrToken) {
      throw apiError(409, 'INVALID_QR_CODE', 'QR code invalide.');
    }

    const updated = await this.prisma.reservation.updateMany({
      where: { id: reservation.id, status: 'CONFIRMED' },
      data: { status: 'COMPLETED', pickedUpAt: new Date() },
    });
    if (updated.count === 0) {
      throw apiError(409, 'RESERVATION_NOT_CONFIRMED', 'La reservation a deja change de statut.');
    }

    await this.prisma.audit(actor, 'RESERVATION_VALIDATED', 'Reservation', reservation.id);
    return mapReservation(await this.prisma.reservation.findUnique({ where: { id: reservation.id }, include: INCLUDE }));
  }

  async getQr(user: any, id: string) {
    const reservation = await this.findAuthorized(user, id);
    if (reservation.status !== 'CONFIRMED' || !reservation.qrToken) {
      throw apiError(409, 'RESERVATION_NOT_CONFIRMED', "Le QR code n'est disponible que pour une reservation confirmee.");
    }
    return {
      qrToken: reservation.qrToken,
      expiresAt: reservation.expiresAt,
      payload: JSON.stringify({
        reservationId: reservation.id,
        reference: reservation.reference,
        qrToken: reservation.qrToken,
      }),
    };
  }

  /** Tache planifiee : expire les reservations echeues, libere les quantites et applique la penalite. */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async expireDue() {
    const now = new Date();
    const due = await this.prisma.reservation.findMany({
      where: { status: { in: CLIENT_STATUSES }, expiresAt: { lt: now } },
    });

    for (const reservation of due) {
      try {
        await this.prisma.$transaction(async (tx) => {
          if (reservation.status === 'PENDING_PAYMENT') {
            const updated = await tx.reservation.updateMany({
              where: { id: reservation.id, status: 'PENDING_PAYMENT' },
              data: { status: 'FAILED' },
            });
            if (updated.count === 0) return;
            await tx.stationProduct.updateMany({
              where: { stationId: reservation.stationId, productId: reservation.productId },
              data: { availableLiters: { increment: reservation.quantityLiters } },
            });
            return;
          }

          const penalty = this.penaltyFor(reservation.totalAmount);
          const credit = reservation.totalAmount - penalty;
          const updated = await tx.reservation.updateMany({
            where: { id: reservation.id, status: 'CONFIRMED' },
            data: { status: 'EXPIRED', penaltyAmount: penalty, creditedAmount: credit },
          });
          if (updated.count === 0) return;

          await tx.stationProduct.updateMany({
            where: { stationId: reservation.stationId, productId: reservation.productId },
            data: { availableLiters: { increment: reservation.quantityLiters } },
          });

          await this.wallet.creditInTx(
            tx,
            reservation.userId,
            credit,
            'CREDIT_NO_SHOW',
            'Reservation non honoree : credit du montant restant',
            reservation.id,
          );
        });

        await this.prisma.audit(
          null,
          reservation.status === 'PENDING_PAYMENT' ? 'RESERVATION_FAILED_UNPAID' : 'RESERVATION_EXPIRED',
          'Reservation',
          reservation.id,
        );
        this.logger.log(`Reservation ${reservation.reference} expiree.`);
      } catch (error) {
        this.logger.error(`Echec de l'expiration de ${reservation.id}`, error as Error);
      }
    }
  }
}
