// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from 'vitest';

// The data file for the page: the T1 format plus paperwork and a "show" entry.
const SHOW = { name: 'Dimension X', date: 'January 29, 2027', techFormDue: '2027-01-01', contractDue: '2027-01-08' };
const ALL = ['music', 'props', 'kitten', 'lighting', 'positions'];
const DONE = { excused: false, received: ALL, contract: true, w9: true, photo: true };

const PERFORMERS = [
  { name: 'Ada', ...DONE },
  { name: 'Bea', ...DONE, received: ['music', 'props', 'kitten'] },
  { name: 'Cy', ...DONE, excused: true, received: [] },
  { name: 'Dee', ...DONE },
];

const file = (performers: object[] = PERFORMERS) => JSON.stringify({ show: SHOW, performers });

// Draws the page from the data file's text. Imported inside each test so that
// every criterion reports its own result.
async function render(text: string) {
  // The path is in a variable so a missing page fails each test, not the whole file.
  const path = '../src/page';
  const { renderPage } = await import(/* @vite-ignore */ path);
  const root = document.createElement('div');
  renderPage(root, text, '2026-12-29');
  return root;
}

describe('T4: the page', () => {
  afterEach(() => void vi.unstubAllGlobals());

  test('T4-1: the page shows the show name and a line like "6 of 10 complete"', async () => {
    const root = await render(file());

    expect(root.textContent).toContain('Dimension X');
    expect(root.textContent).toContain('2 of 4 complete');
  });

  // Since T7, the table shows statuses rather than the individual missing items.
  test('T4-2: every performer appears once with their status', async () => {
    const root = await render(file());

    const rows = [...root.querySelectorAll('[data-performer]')].map((row) => row.textContent ?? '');
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatch(/Ada.*Complete/);
    expect(rows[1]).toMatch(/Bea.*Pending/);
  });

  test('T4-3: each nudge has a Copy button that puts that message on the clipboard', async () => {
    const copied: Record<string, Blob>[] = [];
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(public data: Record<string, Blob>) {}
      },
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: { write: async (items: { data: Record<string, Blob> }[]) => void copied.push(items[0].data) },
      configurable: true,
    });
    const root = await render(
      file([
        { name: 'Ada', ...DONE, w9: false, photo: false },
        { name: 'Bea', ...DONE, w9: false },
      ]),
    );

    // One element marked data-nudge for each message.
    const nudges = [...root.querySelectorAll('[data-nudge]')];
    expect(nudges).toHaveLength(2);
    for (const nudge of nudges) {
      const button = nudge.querySelector('button');
      expect(button?.textContent).toBe('Copy');
      button?.click();
    }
    expect(copied).toHaveLength(2);
    expect(Object.keys(copied[0]).sort()).toEqual(['text/html', 'text/plain']);
    expect(nudges[0].textContent).toContain('Hi Ada!');
    expect(nudges[1].textContent).toContain('Hi Bea!');
  });

  test('T4-4: if the data file is broken, the page shows the error from T1 instead of a blank screen', async () => {
    const root = await render(file([{ name: 'Ada', ...DONE, received: ['porps'] }]));

    expect(root.textContent).toContain('Row 1: unknown item "porps".');
    expect(root.querySelector('[data-performer]')).toBeNull();

    // A broken show entry is reported too.
    const noDueDate = await render(JSON.stringify({ show: { name: 'Dimension X' }, performers: [] }));
    expect(noDueDate.textContent).toContain('"techFormDue"');

    // Paperwork left out is reported, not shown as "No".
    const noW9 = await render(file([{ name: 'Ada', ...DONE, w9: undefined }]));
    expect(noW9.textContent).toContain('Row 1: "w9"');
  });

  // Checked by hand after a merge: a unit test cannot see the live site.
  test.todo('T4-5: merging to main updates the live Vercel page');
});
