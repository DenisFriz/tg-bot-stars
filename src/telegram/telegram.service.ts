import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Telegraf } from 'telegraf';
import { ConfigService } from '@nestjs/config';
import { TransactionsService } from 'src/transactions/transactions.service';
import { ChartService } from 'src/chart/chart.service';
import { Cron } from '@nestjs/schedule';

@Injectable()
export class TelegramService implements OnApplicationBootstrap {
  private bot!: Telegraf;

  constructor(
    private config: ConfigService,
    private readonly transactionService: TransactionsService,
    private readonly chartService: ChartService,
  ) {}

  onModuleInit() {
    const token = this.config.get<string>('BOT_TOKEN');

    if (!token) {
      throw new Error('❌ BOT_TOKEN is missing in environment variables');
    }

    try {
      this.bot = new Telegraf(token);
      this.registerHandlers();
      this.bot.launch();

      console.log('🤖 Telegram bot started');
    } catch (err) {
      console.error('❌ Failed to start Telegram bot:', err);
    }
  }

  async onApplicationBootstrap() {
    try {
      const me = await this.bot.telegram.getMe();

      if (!me?.id) {
        throw new Error('Invalid Telegram bot info');
      }

      const botId = me.id;
      await this.syncStarTransactions(botId);
    } catch (e) {
      console.error('❌ Bootstrap failed:', e);
    }
  }

  private registerHandlers() {
    this.bot.command('stats', async (ctx) => {
      try {
        await this.sendStats(ctx);
      } catch (e) {
        console.error(e);
        await ctx.reply('❌ Ошибка при обработке stats');
      }
    });

    this.bot.action('stats', async (ctx) => {
      try {
        await this.sendStats(ctx);
        await ctx.answerCbQuery();
      } catch (e) {
        console.error(e);
        await ctx.reply('❌ Ошибка при обработке stats');
      }
    });

    this.bot.start(async (ctx) => {
      await ctx.reply(
        `👋 Привет!

          Я бот для статистики и покупок ⭐

          Команды:
          /stats — статистика звёзд
          /buy — купить товар за 1 ⭐`,
      );
    });

    this.bot.command('buy', async (ctx) => {
      try {
        await ctx.replyWithInvoice({
          title: 'Мини-набор бонусов',
          description: 'Покупка за 1 Telegram Star ⭐',
          payload: 'buy_item_1',
          provider_token: '',
          currency: 'XTR',
          prices: [{ label: 'Item', amount: 1 }],
        });
      } catch (e) {
        console.error(e);
        await ctx.reply('❌ Ошибка при создании платежа');
      }
    });

    this.bot.on('successful_payment', async (ctx) => {
      const payment = (ctx.message as any).successful_payment;

      console.log('💰 Payment received:', payment);

      await ctx.reply('🎉 Оплата получена! Ты купил "Мини-набор бонусов" ⭐');
    });
  }

  private async sendStats(ctx: any) {
    const stats = await this.transactionService.getLast7DaysStats();

    const chartData = stats.map((s) => ({
      date: new Date(s.date).toISOString().slice(0, 10),
      stars: s.starsCount,
    }));

    const total = chartData.reduce((sum, d) => sum + d.stars, 0);

    const imageBuffer = await this.chartService.generateChartImage(chartData);

    await ctx.replyWithPhoto(
      { source: imageBuffer },
      {
        caption: `⭐ СТАТИСТИКА ЗВЁЗД

📊 дней: ${chartData.length}
💰 всего звёзд: ${total}`,
      },
    );
  }

  private async syncStarTransactions(botId: number) {
    const transactions = await this.transactionService.getStarTransactions();

    const grouped: Record<string, number> = {};

    for (const t of transactions) {
      const date = new Date(t.date * 1000).toISOString().slice(0, 10);
      grouped[date] = (grouped[date] ?? 0) + (t.amount as number);
    }

    await Promise.all(
      Object.entries(grouped).map(([date, starsCount]) =>
        this.transactionService.setDailyStats(botId, date, starsCount),
      ),
    );
  }

  @Cron('0 3 * * *')
  async handleDailySync() {
    console.log('🔄 Daily sync started');

    const botId = (await this.bot.telegram.getMe()).id;

    const lastTimestamp =
      await this.transactionService.getLastSyncTimestamp(botId);

    const newLastTimestamp = await this.syncIncremental(botId, lastTimestamp);

    await this.transactionService.saveLastSyncTimestamp(
      botId,
      newLastTimestamp,
    );

    console.log('✅ Daily sync finished');
  }

  async syncIncremental(botId: number, lastTimestamp: number) {
    const transactions = await this.transactionService.getStarTransactions(
      0,
      100,
      lastTimestamp,
    );

    const grouped: Record<string, number> = {};

    for (const t of transactions) {
      const ts = t.date * 1000;

      if (ts <= lastTimestamp) continue;

      const date = new Date(ts).toISOString().slice(0, 10);

      grouped[date] = (grouped[date] ?? 0) + t.amount;
    }

    for (const [date, starsCount] of Object.entries(grouped)) {
      await this.transactionService.addStarTransaction({
        botId,
        date,
        starsCount,
      });
    }

    if (transactions.length === 0) {
      return lastTimestamp;
    }

    return Math.max(...transactions.map((t) => t.date * 1000));
  }
}
