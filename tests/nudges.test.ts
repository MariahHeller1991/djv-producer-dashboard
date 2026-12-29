import { describe, expect, test } from 'vitest';
import type { Item, Performer } from '../src/load';

const ALL: Item[] = ['music', 'props', 'kitten', 'lighting', 'positions'];
const SHOW = { name: 'Dimension X', dueDate: 'January 8' };

// A performer who has sent everything except the items listed.
const missing = (name: string, items: Item[], excused = false): Performer => ({
  name,
  excused,
  received: ALL.filter((item) => !items.includes(item)),
});

// Imported inside each test so that every criterion reports its own result.
const nudges = () => import('../src/nudges');

describe('T3: the nudge list', () => {
  test('T3-1: only performers marked Missing items appear; Complete and Excused never do', async () => {
    const { buildNudges } = await nudges();

    const list = buildNudges(
      [missing('Ada', []), missing('Bea', ['music']), missing('Cy', ['music'], true)],
      SHOW,
    );

    expect(list.map((nudge) => nudge.name)).toEqual(['Bea']);
  });

  test('T3-2: the list is sorted by most items missing first, then by name', async () => {
    const { buildNudges } = await nudges();

    const list = buildNudges(
      [
        missing('Dee', ['music']),
        missing('Cy', ['music', 'props']),
        missing('Bea', ['music']),
        missing('Ada', ['music', 'props']),
        missing('Eve', ['music', 'props', 'kitten']),
      ],
      SHOW,
    );

    expect(list.map((nudge) => nudge.name)).toEqual(['Eve', 'Ada', 'Cy', 'Bea', 'Dee']);
  });

  test('T3-3: each message uses the first name, show name and due date, and names the missing items in plain words', async () => {
    const { buildNudges } = await nudges();

    const [nudge] = buildNudges([missing('Ada Lovelace', ['positions', 'lighting'])], SHOW);

    expect(nudge.message).toContain('Ada');
    expect(nudge.message).not.toContain('Lovelace');
    expect(nudge.message).toContain('Dimension X');
    expect(nudge.message).toContain('January 8');
    expect(nudge.message).toContain('your lighting notes and your positions');
  });

  test('T3-4: one missing item reads naturally, two use "and", three or more use commas and "and"', async () => {
    const { buildNudges } = await nudges();
    const message = (items: Item[]) => buildNudges([missing('Ada', items)], SHOW)[0].message;

    expect(message(['music'])).toContain('your music');
    expect(message(['music'])).not.toContain('and your');
    expect(message(['music', 'props'])).toContain('your music and your props');
    expect(message(['music', 'props', 'kitten'])).toContain('your music, your props, and your kitten');
    expect(message(ALL)).toContain(
      'your music, your props, your kitten, your lighting notes, and your positions',
    );
  });

  test('T3-5: when nobody needs a nudge, the list is empty and the page can say everyone is in', async () => {
    const { buildNudges, nudgeHeading } = await nudges();

    const list = buildNudges([missing('Ada', []), missing('Bea', ['music'], true)], SHOW);

    expect(list).toEqual([]);
    expect(nudgeHeading(list)).toMatch(/everyone is in/i);
  });
});
