// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';

// The people here are made up: this repository is public.
const SHOW = { name: 'Dimension X', date: 'January 29, 2027', techFormDue: '2027-01-01', contractDue: '2027-01-08' };
const ALL = ['music', 'props', 'kitten', 'lighting', 'positions'];

const done = { excused: false, received: ALL, contract: true, w9: true, photo: true };
const nothing = { excused: false, received: [] as string[], contract: false, w9: false, photo: false };

// Ada has everything, Bea lacks a tech form, Cy has nothing, and Dee is excused from contract and tech form.
const PERFORMERS = [
  { name: 'Ada', ...done },
  { name: 'Bea', ...done, received: [] },
  { name: 'Cy', ...nothing },
  { name: 'Dee', ...nothing, excused: true, w9: true, photo: true },
];

async function render(today = '2026-12-29', text = JSON.stringify({ show: SHOW, performers: PERFORMERS })) {
  const path = '../src/page';
  const { renderPage } = await import(/* @vite-ignore */ path);
  const root = document.createElement('div');
  renderPage(root, text, today);
  return root as HTMLElement;
}

const widget = (root: Element, name: string) => root.querySelector(`[data-widget="${name}"]`);
const textOf = async (name: string, today?: string) => widget(await render(today), name)?.textContent ?? '';
const slices = (root: Element) =>
  [...root.querySelectorAll('[data-widget="status"] li')].map((li) => li.textContent);

describe('T12: dashboard widgets', () => {
  test('T12-1: four widgets sit above the performer table', async () => {
    const root = await render();
    const widgets = [...root.querySelectorAll('[data-widget]')];
    const table = root.querySelector('table')!;

    expect(widgets.map((w) => w.getAttribute('data-widget'))).toEqual(['status', 'days', 'tasks', 'follow-ups']);
    for (const w of widgets) {
      expect(w.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  test('T12-2: the pie chart puts each performer in exactly one slice', async () => {
    const root = await render('2027-01-02');

    // On January 2 the tech form is late and the contract is not yet due.
    expect(slices(root)).toEqual(['Complete: 1', 'Late: 2', 'Excused Late: 1']);
    expect(root.querySelectorAll('[data-widget="status"] svg [data-slice]')).toHaveLength(3);
  });

  test('T12-3: every slice has a text label and a count, and an empty slice is left out', async () => {
    const root = await render('2026-12-29');

    expect(slices(root)).toEqual(['Complete: 1', 'Pending: 3']);
    expect(root.querySelectorAll('[data-widget="status"] svg [data-slice]')).toHaveLength(2);
  });

  test('T12-4: days to show counts whole days to January 29, 2027, then "Show day" and "Show has passed"', async () => {
    expect(await textOf('days', '2026-12-29')).toMatch(/\b31\b/);
    expect(await textOf('days', '2027-01-28')).toMatch(/\b1\b/);
    expect(await textOf('days', '2027-01-29')).toContain('Show day');
    expect(await textOf('days', '2027-01-30')).toContain('Show has passed');
  });

  test('T12-5: open tasks counts every outstanding item, leaving out excused late ones', async () => {
    // Bea: tech form. Cy: all four. Dee: contract and tech form, until they become excused late.
    expect(await textOf('tasks', '2026-12-29')).toMatch(/\b7\b/);
    expect(await textOf('tasks', '2027-01-09')).toMatch(/\b5\b/);
  });

  test('T12-6: follow-ups due counts performers with an open item that is late or due within 3 days', async () => {
    // Nothing is due within 3 days yet.
    expect(await textOf('follow-ups', '2026-12-28')).toMatch(/\b0\b/);
    // The tech form is due in 3 days: Bea, Cy and Dee.
    expect(await textOf('follow-ups', '2026-12-29')).toMatch(/\b3\b/);
    // Dee's late items are excused, which leaves Bea and Cy.
    expect(await textOf('follow-ups', '2027-01-09')).toMatch(/\b2\b/);
  });

  test('T12-7: the widgets never disagree with the table', async () => {
    const root = await render('2027-01-02');
    const cells = [...root.querySelectorAll('tbody td')].map((cell) => cell.textContent ?? '');
    const open = cells.filter((cell) => ['Pending', 'Late', 'No'].includes(cell)).length;
    const counted = slices(root).reduce((sum, slice) => sum + Number(slice?.split(': ')[1]), 0);

    expect(widget(root, 'tasks')?.textContent).toMatch(new RegExp(`\\b${open}\\b`));
    expect(counted).toBe(root.querySelectorAll('tbody tr').length);
  });

  test('T12-8: with a broken data file the page shows the error and no widgets', async () => {
    const broken = await render('2026-12-29', 'not json');
    expect(broken.textContent).toContain('not valid JSON');
    expect(broken.querySelector('[data-widget]')).toBeNull();

    // A show date that cannot be read is reported too, rather than counted wrongly.
    const badDate = await render(
      '2026-12-29',
      JSON.stringify({ show: { ...SHOW, date: 'someday' }, performers: PERFORMERS }),
    );
    expect(badDate.textContent).toContain('"date"');
    expect(badDate.querySelector('[data-widget]')).toBeNull();
  });

  test.todo('T12-9: on a phone the widgets stack in one column, with no sideways scrolling (by eye)');
});
