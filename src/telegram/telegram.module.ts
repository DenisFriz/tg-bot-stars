import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { TransactionsModule } from 'src/transactions/transactions.module';
import { ChartModule } from 'src/chart/chart.module';

@Module({
  imports: [TransactionsModule, ChartModule],
  providers: [TelegramService],
})
export class TelegramModule {}
