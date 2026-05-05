import mongoose from 'mongoose';
import * as dotenv from 'dotenv';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/telegram-bot';

const dailyStatsSchema = new mongoose.Schema(
  {
    botId: { type: Number, required: true, index: true },
    date: { type: Date, required: true },
    starsCount: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    collection: 'daily_stars_stats',
  },
);

dailyStatsSchema.index({ botId: 1, date: 1 }, { unique: true });

const DailyStatsModel = mongoose.model('DailyStarsTransactionStats', dailyStatsSchema);

async function seedMockTransactions() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB');

    const botId = 0;
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);

      const starsCount = Math.floor(Math.random() * 300) + 50;

      await DailyStatsModel.updateOne(
        { botId, date },
        { $set: { botId, date, starsCount } },
        { upsert: true },
      );

      console.log(`Seeded ${date.toISOString().split('T')[0]} → ${starsCount} stars`);
    }

    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seedMockTransactions();
