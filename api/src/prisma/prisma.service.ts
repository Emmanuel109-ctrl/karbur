import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /** Trace une operation sensible sans jamais faire echouer l'action métier. */
  async audit(actor: any, action: string, entity: string, entityId?: string, metadata?: unknown) {
    try {
      await this.auditLog.create({
        data: {
          actorId: actor?.sub ?? null,
          actorName: actor?.fullName ?? null,
          action,
          entity,
          entityId: entityId ?? null,
          metadata: metadata ? JSON.stringify(metadata) : null,
        },
      });
    } catch (error) {
      console.warn('Audit ignore :', action, (error as Error).message);
    }
  }
}
