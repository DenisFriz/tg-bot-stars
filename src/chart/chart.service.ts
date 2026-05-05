import { Injectable } from '@nestjs/common';
import * as echarts from 'echarts';
import { createCanvas } from 'canvas';

@Injectable()
export class ChartService {
  private cache = new Map<string, { buffer: Buffer; expiresAt: number }>();

  // 5 minute
  private CACHE_TTL = 5 * 60 * 1000;

  async generateChartImage(
    data: { date: string; stars: number }[],
  ): Promise<Buffer> {
    const now = Date.now();

    for (const [key, value] of this.cache.entries()) {
      if (value.expiresAt <= now) {
        this.cache.delete(key);
      }
    }

    const cacheKey = data.map((d) => `${d.date}:${d.stars}`).join('|');

    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiresAt > now) {
      return cached.buffer;
    }

    const width = 800;
    const height = 400;

    const canvas = createCanvas(width, height);
    const chart = echarts.init(canvas as any);

    const xData = data.map((d) => d.date);
    const starsData = data.map((d) => d.stars);

    const STAR_PRICE = 0.02;

    const priceData = starsData.map((s) => s * STAR_PRICE);

    const option = {
      backgroundColor: '#0f111a',

      xAxis: {
        type: 'category',
        data: xData,
        axisLabel: {
          color: '#cfcfcf',
        },
      },

      yAxis: [
        {
          type: 'value',
          axisLabel: {
            color: '#f7c948',
            formatter: (v: number) => `⭐ ${v}`,
          },
          splitLine: {
            lineStyle: { color: 'rgba(255,255,255,0.08)' },
          },
        },
        {
          type: 'value',
          axisLabel: {
            color: '#f7c948',
            formatter: (v: number) => `$${v}`,
          },
          splitLine: { show: false },
        },
      ],

      series: [
        {
          type: 'bar',
          yAxisIndex: 0,
          data: starsData,
          itemStyle: { color: '#f7c948' },
          barWidth: 10,
        },
        {
          type: 'line',
          yAxisIndex: 1,
          data: priceData,
          lineStyle: {
            color: 'transparent',
          },
          symbol: 'none',
        },
      ],
    };

    try {
      chart.setOption(option);

      const buffer = canvas.toBuffer('image/png');

      chart.dispose();

      if (this.cache.size > 100) {
        this.cache.clear();
      }

      this.cache.set(cacheKey, {
        buffer,
        expiresAt: now + this.CACHE_TTL,
      });

      return buffer;
    } catch (error) {
      chart.dispose();
      throw error;
    }
  }
}
