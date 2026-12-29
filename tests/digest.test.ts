import { describe, expect, test } from 'vitest';

// The shows and people here are made up. The layout matches the DejaView roadmap.
const TITLE = [['Roadmap'], ['Pick a show type and type the show date on a purple row.'], []];
const HEADINGS = ['Show / Milestone', 'Show type', 'Show date', 'Last date', 'Due', 'Owner', 'Status', 'Notes'];
const show = (name: string) => [name, 'Pop-up show', '2027-03-01', '', '2027-01-01', '← next due', '0 of 2 done', ''];
const step = (name: string, due: string, owner = 'Ada', status = '') => [name, '', '', '', due, owner, status, ''];
const roadmap = (...rows: string[][]) => [...TITLE, HEADINGS, ...rows];
const TODAY = '2027-01-04';

// Imported inside each test so that every criterion reports its own result.
async function digest() {
  const path = '../src/digest';
  return import(/* @vite-ignore */ path);
}
const write = async (rows: string[][]) =>
  (await digest()).writeDigest(rows, TODAY) as { subject: string; text: string };

describe('T13: Monday email from the roadmap', () => {
  test('T13-1: overdue and next-14-day milestones are listed under their show, soonest first', async () => {
    const { text } = await write(
      roadmap(
        show('MAR · Moon'),
        step('Edge of window', '2027-01-18'),
        step('Too far off', '2027-01-19'),
        step('Due today', '2027-01-04'),
        step('Late', '2026-12-30'),
      ),
    );

    expect(text).toContain(
      [
        'Ada',
        '  Overdue',
        '    Dec 30 · MAR · Moon · Late',
        '  Next 14 days',
        '    Jan 4 · MAR · Moon · Due today',
        '    Jan 18 · MAR · Moon · Edge of window',
      ].join('\n'),
    );
    expect(text).not.toContain('Too far off');
  });

  test('T13-2: milestones marked Done, show rows and blank rows are left out', async () => {
    const { text, subject } = await write(
      roadmap(show('Moon'), step('Finished', '2026-12-01', 'Ada', 'Done'), [], step('Open', '2026-12-02')),
    );

    expect(text).not.toContain('Finished');
    expect(text).not.toContain('next due');
    expect(subject).toBe('DejaView roadmap: 1 overdue, 0 due soon');
  });

  test('T13-3: grouped by owner, shared items under each, unowned last', async () => {
    const { text, subject } = await write(
      roadmap(
        show('Moon'),
        step('Nobody', '2026-12-01', ''),
        step('Shared', '2026-12-02', 'Bea/Ada'),
        step('Lower case', '2026-12-03', 'ada'),
      ),
    );

    const owners = text.split('\n').filter((line) => /^\S/.test(line));
    expect(owners).toEqual(['Ada', 'Bea', 'No owner yet']);
    expect(text.match(/· Shared/g)).toHaveLength(2);
    expect(subject).toBe('DejaView roadmap: 3 overdue, 0 due soon');
  });

  test('T13-4: an open milestone without a date is flagged, not dropped', async () => {
    const { text } = await write(roadmap(show('Moon'), step('Book venue', '')));

    expect(text).toContain('  Needs a date\n    Moon · Book venue');
  });

  test('T13-5: says so when nothing is due', async () => {
    const { text, subject } = await write(roadmap(show('Moon'), step('Later', '2027-06-01')));

    expect(subject).toBe('DejaView roadmap: 0 overdue, 0 due soon');
    expect(text).toContain('Nothing overdue or due in the next 14 days.');
  });

  test('T13-6: fails loudly if the roadmap headings have changed', async () => {
    const renamed = [...TITLE, HEADINGS.map((h) => (h === 'Status' ? 'State' : h)), show('Moon')];

    await expect(write(renamed)).rejects.toThrow(/Status/);
  });
});
