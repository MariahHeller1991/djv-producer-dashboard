import { describe, expect, test } from 'vitest';

// Data file format (JSON). The top-level "performers" key is assumed.
//
//   { "performers": [ { "name": "Ada", "excused": false, "received": ["music"] } ] }
//
// "Row" in an error means the performer's position in the list, starting at 1.
const file = (...performers: object[]) => JSON.stringify({ performers });

// Imported inside each test so that every criterion reports its own result.
async function load(text: string) {
  const { loadPerformers } = await import('../src/load');
  return loadPerformers(text);
}

describe('T1: load performers from one data file', () => {
  test('T1-1: a valid file loads, and every performer comes back with name, excused and received items', async () => {
    const valid = [
      { name: 'Ada', excused: false, received: ['music', 'props', 'kitten'] },
      { name: 'Bea', excused: false, received: ['lighting', 'positions'] },
      { name: 'Cy', excused: true, received: [] },
    ];

    await expect(load(file(...valid))).resolves.toEqual(valid);
  });

  test('T1-2: a performer with no name is rejected with an error that says which row is wrong', async () => {
    const text = file(
      { name: 'Ada', excused: false, received: ['music'] },
      { excused: false, received: ['props'] },
    );

    await expect(load(text)).rejects.toThrow(/row 2\b/i);
  });

  test('T1-3: an item that is not one of the five is rejected, and the error names the bad item', async () => {
    const text = file({ name: 'Ada', excused: false, received: ['music', 'porps'] });

    await expect(load(text)).rejects.toThrow(/porps/);
  });

  test('T1-4: a performer listed with the same item twice counts it once', async () => {
    const text = file({ name: 'Ada', excused: false, received: ['music', 'props', 'music'] });

    await expect(load(text)).resolves.toEqual([
      { name: 'Ada', excused: false, received: ['music', 'props'] },
    ]);
  });

  test('T1-5: a file with no performers loads as an empty list, not an error', async () => {
    await expect(load(file())).resolves.toEqual([]);
  });

  test('T1-6: a wrong excused value or a misspelled field is rejected with an error that says which row is wrong', async () => {
    const good = { name: 'Ada', excused: false, received: ['music'] };
    const textNotBoolean = file(good, { name: 'Bea', excused: 'false', received: [] });
    const misspelledField = file(good, { name: 'Bea', excused: false, recieved: ['props'] });

    await expect(load(textNotBoolean)).rejects.toThrow(/row 2\b/i);
    await expect(load(misspelledField)).rejects.toThrow(/row 2\b/i);
  });
});
