import { describe, expect, test } from 'vitest';
import type { Item, Performer } from '../src/load';

const ALL: Item[] = ['music', 'props', 'kitten', 'lighting', 'positions'];
const performer = (received: Item[], excused = false): Performer => ({ name: 'Ada', excused, received });

// Imported inside each test so that every criterion reports its own result.
const status = () => import('../src/status');

describe('T2: each performer’s status', () => {
  test('T2-1: all five items received means Complete', async () => {
    const { getStatus } = await status();

    expect(getStatus(performer(ALL))).toEqual({ status: 'Complete', missing: [] });
  });

  test('T2-2: any item missing means Missing items, listed in a fixed order', async () => {
    const { getStatus } = await status();

    expect(getStatus(performer(['positions', 'props']))).toEqual({
      status: 'Missing items',
      missing: ['music', 'kitten', 'lighting'],
    });
  });

  test('T2-3: Excused wins over everything else, even with items missing', async () => {
    const { getStatus } = await status();

    expect(getStatus(performer([], true))).toEqual({ status: 'Excused', missing: [] });
    expect(getStatus(performer(ALL, true))).toEqual({ status: 'Excused', missing: [] });
  });

  test('T2-4: the summary counts each status, and the counts add up to the number of performers', async () => {
    const { summarize } = await status();
    const performers = [performer(ALL), performer(ALL), performer(['music']), performer([], true)];

    const summary = summarize(performers);

    expect(summary).toEqual({ Complete: 2, 'Missing items': 1, Excused: 1 });
    expect(Object.values(summary).reduce((a, b) => a + b, 0)).toBe(performers.length);
  });
});
