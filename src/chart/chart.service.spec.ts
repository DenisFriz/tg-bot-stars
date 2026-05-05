import { Test, TestingModule } from '@nestjs/testing';
import { ChartService } from './chart.service';

describe('ChartService', () => {
  let service: ChartService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ChartService],
    }).compile();

    service = module.get<ChartService>(ChartService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should generate chart image buffer', async () => {
    const mockData = [
      { date: '2025-05-01', stars: 10 },
      { date: '2025-05-02', stars: 20 },
      { date: '2025-05-03', stars: 15 },
    ];

    const result = await service.generateChartImage(mockData);

    expect(result).toBeInstanceOf(Buffer);
    expect(result.length).toBeGreaterThan(0);
  });
});
