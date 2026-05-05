import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type DailyStarsTransactionDocument = DailyStarsTransactionStats &
  Document;

@Schema({ timestamps: true, collection: 'daily_stars_stats' })
export class DailyStarsTransactionStats {
  @Prop({ required: true, index: true })
  botId!: number;

  @Prop({ type: Date, required: true })
  date!: Date;

  @Prop({ required: true, default: 0 })
  starsCount!: number;
}

export const DailyTransactionStatsSchema = SchemaFactory.createForClass(
  DailyStarsTransactionStats,
);

DailyTransactionStatsSchema.index({ botId: 1, date: 1 }, { unique: true });
