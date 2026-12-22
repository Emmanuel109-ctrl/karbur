import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { apiError } from '../common/api-error';
import { pageMeta, parsePaging } from '../common/pagination';
import { RefundRequestDto } from './dto';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  /** Credite un wallet dans une transaction Prisma existante. */
  async creditInTx(tx: any, userId: string, amount: number, type: string, reason: string, reservationId?: string) {
    if (amount <= 0) return null;
    const wallet = await tx.wallet.upsert({
      where: { userId },
      create: { userId, balance: amount },
      update: { balance: { increment: amount } },
    });
    return tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type,
        amount,
        balanceAfter: wallet.balance,
        reason,
        reservationId: reservationId ?? null,
      },
    });
  }

  /** Debite un wallet dans une transaction Prisma existante, sans jamais passer en negatif. */
  async debitInTx(tx: any, userId: string, amount: number, type: string, reason: string) {
    const wallet = await tx.wallet.findUnique({ where: { userId } });
    if (!wallet || wallet.balance < amount) {
      throw apiError(422, 'INSUFFICIENT_WALLET_BALANCE', 'Solde du wallet insuffisant.');
    }
    const updated = await tx.wallet.update({
      where: { userId },
      data: { balance: { decrement: amount } },
    });
    return tx.walletTransaction.create({
      data: { walletId: wallet.id, type, amount, balanceAfter: updated.balance, reason },
    });
  }

  async getWallet(userId: string) {
    const wallet = await this.prisma.wallet.upsert({
      where: { userId },
      create: { userId, balance: 0 },
      update: {},
    });
    return { balance: wallet.balance, currency: 'XOF', expiresAt: null };
  }

  async listTransactions(userId: string, query: any) {
    const { page, limit, skip } = parsePaging(query);
    const wallet = await this.prisma.wallet.upsert({
      where: { userId },
      create: { userId, balance: 0 },
      update: {},
    });
    const [items, total] = await this.prisma.$transaction([
      this.prisma.walletTransaction.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.walletTransaction.count({ where: { walletId: wallet.id } }),
    ]);
    return {
      data: items.map((item) => ({
        id: item.id,
        type: item.type,
        amount: item.amount,
        balanceAfter: item.balanceAfter,
        reason: item.reason,
        reservationId: item.reservationId,
        createdAt: item.createdAt,
      })),
      meta: pageMeta(page, limit, total),
    };
  }

  async requestRefund(userId: string, dto: RefundRequestDto) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.refundRequest.create({
        data: { userId, amount: dto.amount, phoneNumber: dto.phoneNumber },
      });
      await this.debitInTx(tx, userId, dto.amount, 'DEBIT_REFUND', 'Demande de remboursement');
      return request;
    });
  }
}
