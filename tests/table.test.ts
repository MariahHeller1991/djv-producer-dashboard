// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';

// The people here are made up: this repository is public.
const SHOW = { name: 'Dimension X', techFormDue: '2027-01-01', contractDue: '2027-01-08' };
const ALL = ['music', 'props', 'kitten', 'lighting', 'positions'];

const person = (name: string, changes: object = {}) => ({
  name,
  excused: false,
  received: [] as string[],
  contract: false,
  w9: false,
  photo: false,
  ...changes,
});

// Imported inside each test so that every criterion reports its own result.
async function table(performers: object[], today = '2026-12-29') {
  const path = '../src/page';
  const { renderPage } = await import(/* @vite-ignore */ path);
  const root = document.createElement('div');
  renderPage(root, JSON.stringify({ show: SHOW, performers }), today);
  const cells = (selector: string) =>
    [...root.querySelectorAll(selector)].map((row) => [...row.children].map((cell) => cell.textContent));
  return { head: cells('table thead tr')[0], rows: cells('table tbody tr') };
}

describe('T7: performers in a table', () => {
  test('T7-1: the columns are Performer, Contract Status, Tech Form Status, W9 Received and Photo Received', async () => {
    const { head } = await table([person('Ada')]);

    expect(head).toEqual(['Performer', 'Contract Status', 'Tech Form Status', 'W9 Received', 'Photo Received']);
  });

  test('T7-2: every performer has exactly one row', async () => {
    const { rows } = await table([person('Ada'), person('Bea'), person('Cy')]);

    expect(rows.map((row) => row[0])).toEqual(['Ada', 'Bea', 'Cy']);
  });

  test('T7-3: contract and tech form status are each Complete once received, even if late', async () => {
    const { rows } = await table(
      [person('Ada', { contract: true }), person('Bea', { received: ALL })],
      '2027-01-20',
    );

    expect(rows.map((row) => [row[1], row[2]])).toEqual([
      ['Complete', 'Late'],
      ['Late', 'Complete'],
    ]);
  });

  test('T7-4: otherwise it is Pending through the due date and Late after it', async () => {
    const statuses = async (today: string) => (await table([person('Ada')], today)).rows[0].slice(1, 3);

    expect(await statuses('2027-01-01')).toEqual(['Pending', 'Pending']);
    expect(await statuses('2027-01-02')).toEqual(['Pending', 'Late']);
    expect(await statuses('2027-01-09')).toEqual(['Late', 'Late']);
  });

  test('T7-5: a late item you have excused shows Excused Late', async () => {
    const { rows } = await table([person('Ada', { excused: true })], '2027-01-09');

    expect(rows[0].slice(1, 3)).toEqual(['Excused Late', 'Excused Late']);
  });

  test('T7-6: W9 and photo show Yes or No', async () => {
    const { rows } = await table([person('Ada', { w9: true }), person('Bea', { photo: true })]);

    expect(rows.map((row) => row.slice(3))).toEqual([
      ['Yes', 'No'],
      ['No', 'Yes'],
    ]);
  });
});
