import { Module } from '@nestjs/common';
import { DevicesController, FavoritesController, ReportsController } from './engagement.controllers';

@Module({
  controllers: [FavoritesController, ReportsController, DevicesController],
})
export class EngagementModule {}
