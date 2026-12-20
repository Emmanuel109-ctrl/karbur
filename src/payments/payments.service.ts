import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { apiError } from '../common/api-error';
import { CreatePaymentDto, PaymentWebhookDto } from './dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async create(user: any, dto: CreatePaymentDto, idempotencyKey?: string) {
    if (idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey },
        include: { reservation: true },
      });
      if (existing) {
        if (existing.reservation.userId !== user.sub) {
          throw apiError(409, 'IDEMPOTENCY_KEY_CONFLICT', 'Cle d idempotence deja utilisee.');
        }
        return existing;
      }
    }

    const reservation = await this.prisma.reservation.findUnique({ where: { id: dto.reservationId } });
    if (!reservation || reservation.userId !== user.sub) {
      throw apiError(404, 'RESERVATION_NOT_FOUND', 'Reservation introuvable.');
    }
    if (reservation.status !== 'PENDING_PAYMENT') {
      throw apiError(409, 'RESERVATION_NOT_PAYABLE', 'Cette reservation ne peut plus etre payee.');
    }
    if (reservation.expiresAt < new Date()) {
      throw apiError(409, 'RESERVATION_EXPIRED', 'La reservation a expire.');
    }

    // Le montant n'est jamais transmis par le client : il est impose par le serveur.
    const amount = reservation.totalAmount;

    try {
      const payment = await this.prisma.$transaction(async (tx) => {
        // En version 1, le fournisseur MOCK (et les fournisseurs reels tant qu'ils ne sont pas branches) accepte immediatement.
        const created = await tx.payment.create({
          data: {
            reservationId: reservation.id,
            amount,
            provider: dto.provider,
            providerRef: `MOCK-${randomUUID().slice(0, 8).toUpperCase()}`,
            status: 'SUCCEEDED',
            idempotencyKey: idempotencyKey || null,
          },
        });
        await tx.reservation.update({
          where: { id: reservation.id },
          data: { status: 'CONFIRMED', qrToken: randomBytes(16).toString('hex') },
        });
        return created;
      });

      await this.prisma.audit(user, 'PAYMENT_SUCCEEDED', 'Payment', payment.id, {
        reservationId: reservation.id,
        amount,
        provider: dto.provider,
      });
      return payment;
    } catch (error: any) {
      if (error?.code === 'P2002') {
        if (idempotencyKey) {
          const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
          if (existing) return existing;
        }
        throw apiError(409, 'PAYMENT_ALREADY_EXISTS', 'Cette reservation a deja un paiement.');
      }
      throw error;
    }
  }

  async getOne(user: any, paymentId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { reservation: { include: { station: true } } },
    });
    if (!payment) throw apiError(404, 'PAYMENT_NOT_FOUND', 'Paiement introuvable.');

    if (user.role === 'CLIENT' && payment.reservation.userId !== user.sub) {
      throw apiError(404, 'PAYMENT_NOT_FOUND', 'Paiement introuvable.');
    }
    if (user.role === 'AGENT' && payment.reservation.stationId !== user.stationId) {
      throw apiError(403, 'FORBIDDEN', "Ce paiement appartient a une autre station.");
    }

    const { reservation, ...rest } = payment;
    return rest;
  }

  async handleWebhook(signature: string | undefined, rawBody: string, body: PaymentWebhookDto) {
    const secret = this.config.get('PAYMENT_WEBHOOK_SECRET') || '';
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    if (!signature || signature !== expected) {
      throw apiError(401, 'INVALID_SIGNATURE', 'Signature de webhook invalide.');
    }

    const payment = await this.prisma.payment.findFirst({ where: { providerRef: body.providerRef } });
    if (!payment) throw apiError(404, 'PAYMENT_NOT_FOUND', 'Paiement introuvable.');
    if (payment.status !== 'PENDING') {
      // Deja traite : on acquitte sans effet de bord (idempotence du webhook).
      return { received: true };
    }

    await this.prisma.$transaction(async (tx) => {
      if (body.status === 'SUCCEEDED') {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } });
        await tx.reservation.update({
          where: { id: payment.reservationId },
          data: { status: 'CONFIRMED', qrToken: randomBytes(16).toString('hex') },
        });
      } else {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
        const reservation = await tx.reservation.findUnique({ where: { id: payment.reservationId } });
        if (reservation && reservation.status === 'PENDING_PAYMENT') {
          await tx.reservation.update({ where: { id: reservation.id }, data: { status: 'FAILED' } });
          await tx.stationProduct.updateMany({
            where: { stationId: reservation.stationId, productId: reservation.productId },
            data: { availableLiters: { increment: reservation.quantityLiters } },
          });
        }
      }
    });

    this.logger.log(`Webhook traite pour ${body.providerRef} : ${body.status}`);
    return { received: true };
  }
}
