import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  DailyStarsTransactionDocument,
  DailyStarsTransactionStats,
} from './schemas/daily-transaction-stats.schema';
import { AddStarTransactionDTO } from './dto/add-star-transaction.dto';
import { ConfigService } from '@nestjs/config';
import {
  SyncCheckpoint,
  SyncCheckpointDocument,
} from './schemas/sync-checkpoint.schema';

@Injectable()
export class TransactionsService {
  private apiUrl = 'https://api.telegram.org/bot';

  constructor(
    private config: ConfigService,
    @InjectModel(DailyStarsTransactionStats.name)
    private readonly dailyStatsModel: Model<DailyStarsTransactionDocument>,
    @InjectModel(SyncCheckpoint.name)
    private readonly checkpointModel: Model<SyncCheckpointDocument>,
  ) {}

  private async requestTelegram(
    method: string,
    payload?: Record<string, unknown>,
    maxRetries: number = 3,
  ): Promise<any | null> {
    const token = this.config.get<string>('BOT_TOKEN');

    if (!token) {
      throw new Error('BOT_TOKEN is missing');
    }

    const url = `${this.apiUrl}${token}/${method}`;

    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload ?? {}),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        const data = await res.json();

        if (data?.ok) {
          return data.result;
        }

        if (data?.error_code === 429 && data?.parameters?.retry_after) {
          const delay = (data.parameters.retry_after + 1) * 1000;
          await new Promise((r) => setTimeout(r, delay));
          attempt++;
          continue;
        }

        console.error(`[Telegram API] Error:`, data?.description);
        return null;
      } catch (err) {
        console.error(`Attempt ${attempt + 1} failed:`, err);

        attempt++;

        await new Promise((r) => setTimeout(r, Math.min(1000 * attempt, 5000)));
      }
    }

    throw new Error('Telegram API failed after retries');
  }

  async getStarTransactions(
    offset: number = 0,
    limit: number = 100,
    sinceTimestamp: number = 0,
  ) {
    const all: any[] = [];

    while (true) {
      const data = await this.requestTelegram('getStarTransactions', {
        offset,
        limit,
      });

      if (!data || !Array.isArray(data.transactions)) break;

      const page: any[] = data.transactions;
      all.push(...page);

      if (sinceTimestamp > 0 && page.length > 0) {
        const pageMinTs = Math.min(...page.map((t) => t.date * 1000));
        if (pageMinTs <= sinceTimestamp) break;
      }

      if (!data.next_offset) break;

      offset = data.next_offset;
    }

    return all;
  }

  async addStarTransaction(dto: AddStarTransactionDTO) {
    await this.dailyStatsModel.updateOne(
      {
        botId: dto.botId,
        date: new Date(dto.date),
      },
      {
        $inc: { starsCount: dto.starsCount },
      },
      { upsert: true },
    );
  }

  async setDailyStats(botId: number, date: string, starsCount: number) {
    await this.dailyStatsModel.updateOne(
      { botId, date: new Date(date) },
      { $set: { starsCount } },
      { upsert: true },
    );
  }

  async getLast7DaysStats() {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);

    return this.dailyStatsModel
      .find({
        date: {
          $gte: start,
          $lte: end,
        },
      })
      .sort({ date: 1 });
  }

  async getLastSyncTimestamp(botId: number): Promise<number> {
    const doc = await this.checkpointModel.findOne({ botId });

    return doc?.lastSyncTimestamp ?? 0;
  }

  async saveLastSyncTimestamp(botId: number, timestamp: number) {
    await this.checkpointModel.updateOne(
      { botId },
      {
        $set: {
          botId,
          lastSyncTimestamp: timestamp,
        },
      },
      { upsert: true },
    );
  }
}
