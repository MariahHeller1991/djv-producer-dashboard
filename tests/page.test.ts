// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest';

// Assumed data file for the page: the T1 format plus a "show" entry.
const SHOW = { name: 'Dimension X', date: 'January 29, 2027', dueDate: 'January 8' };
const ALL = ['music', 'props', 'kitten', 'lighting', 'positions'];

const PERFORMERS = [
  { name: 'Ada', excused: false, received: ALL },
  { name: 'Bea', excused: false, received: ['music', 'props', 'kitten'] },
  { name: 'Cy', excused: true, received: [] },
  { name: 'Dee', excused: false, received: ALL },
];

const file = (performers: object[] = PERFORMERS) => JSON.stringify({ show: SHOW, performers });

// Draws the page from the data file's text. Imported inside each test so that
// every criterion reports its own result.
async function render(text: string) {
  // The path is in a variable so a missing page fails each test, not the whole file.
  const path = '../src/page';
  const { renderPage } = await import(/* @vite-ignore */ path);
  const root = document.createElement('div');
  renderPage(root, text);
  return root;
}

const texts = (root: Element, selector: string) =>
  [...root.querySelectorAll(selector)].map((element) => element.textContent ?? '');

describe('T4: the page', () => {
  test('T4-1: the page shows the show name and a line like "6 of 10 complete"', async () => {
    const root = await render(file());

    expect(root.textContent).toContain('Dimension X');
    expect(root.textContent).toContain('2 of 4 complete');
  });

  test('T4-2: every performer appears once with their status, and missing items are shown for anyone behind', async () => {
    const root = await render(file());

    // One element marked data-performer for each person, in file order.
    const rows = texts(root, '[data-performer]');
    expect(rows).toHaveLength(4);
    const [ada, bea, cy, dee] = rows;
    expect(ada).toMatch(/Ada.*Complete/s);
    expect(bea).toMatch(/Bea.*Missing items.*lighting.*positions/s);
    expect(cy).toMatch(/Cy.*Excused/s);
    expect(dee).toMatch(/Dee.*Complete/s);
    // Only the person who is behind has items listed.
    for (const row of [ada, cy, dee]) {
      expect(row).not.toMatch(/music|props|kitten|lighting|positions/);
    }
  });

  test('T4-3: each nudge has a Copy button that puts that message on the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const root = await render(
      file([
        { name: 'Ada', excused: false, received: [] },
        { name: 'Bea', excused: false, received: ['music'] },
      ]),
    );

    // One element marked data-nudge for each message.
    const nudges = [...root.querySelectorAll('[data-nudge]')];
    expect(nudges).toHaveLength(2);
    for (const [index, name] of ['Ada', 'Bea'].entries()) {
      const button = nudges[index].querySelector('button');
      expect(button?.textContent).toBe('Copy');
      button?.click();

      const copied: string = writeText.mock.lastCall?.[0];
      expect(copied).toContain(name);
      expect(nudges[index].textContent).toContain(copied);
    }
    expect(writeText).toHaveBeenCalledTimes(2);
  });

  test('T4-4: if the data file is broken, the page shows the error from T1 instead of a blank screen', async () => {
    const root = await render(file([{ name: 'Ada', excused: false, received: ['porps'] }]));

    expect(root.textContent).toContain('Row 1: unknown item "porps".');
    expect(root.querySelector('[data-performer]')).toBeNull();

    // A broken show entry is reported too.
    const noDueDate = await render(JSON.stringify({ show: { name: 'Dimension X' }, performers: [] }));
    expect(noDueDate.textContent).toContain('"dueDate"');
  });

  // Checked by hand after a merge: a unit test cannot see the live site.
  test.todo('T4-5: merging to main updates the live Vercel page');
});
