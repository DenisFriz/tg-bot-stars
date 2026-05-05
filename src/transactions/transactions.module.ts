import { Module } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  DailyStarsTransactionStats,
  DailyTransactionStatsSchema,
} from './schemas/daily-transaction-stats.schema';
import {
  SyncCheckpoint,
  SyncCheckpointSchema,
} from './schemas/sync-checkpoint.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: DailyStarsTransactionStats.name,
        schema: DailyTransactionStatsSchema,
      },
      {
        name: SyncCheckpoint.name,
        schema: SyncCheckpointSchema,
      },
    ]),
  ],
  providers: [TransactionsService],
  exports: [TransactionsService],
})
export class TransactionsModule {}
