import { IsInt, IsString, Min } from 'class-validator';

export class AddStarTransactionDTO {
  @IsInt()
  botId!: number;

  @IsString()
  date!: string;

  @IsInt()
  @Min(0)
  starsCount!: number;
}
