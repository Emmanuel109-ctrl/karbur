import { Module } from '@nestjs/common';
import { PublicController, StationsController } from './stations.controller';
import { StationsService } from './stations.service';

@Module({
  controllers: [StationsController, PublicController],
  providers: [StationsService],
  exports: [StationsService],
})
export class StationsModule {}
