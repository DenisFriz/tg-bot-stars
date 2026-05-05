import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type SyncCheckpointDocument = SyncCheckpoint & Document;

@Schema({ timestamps: true, collection: 'sync_checkpoints' })
export class SyncCheckpoint {
  @Prop({ required: true })
  botId!: number;

  @Prop({ required: true, default: 0 })
  lastSyncTimestamp!: number;
}

export const SyncCheckpointSchema =
  SchemaFactory.createForClass(SyncCheckpoint);

SyncCheckpointSchema.index({ botId: 1 }, { unique: true });
