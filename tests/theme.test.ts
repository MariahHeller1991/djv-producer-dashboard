// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';

const data = JSON.stringify({
  show: { name: 'Dimension X', techFormDue: '2027-01-01', contractDue: '2027-01-08' },
  performers: [{ name: 'Ada', excused: false, received: [], contract: false, w9: false, photo: true }],
});

async function render(text = data) {
  const path = '../src/page';
  const { renderPage } = await import(/* @vite-ignore */ path);
  const root = document.createElement('div');
  renderPage(root, text, '2027-01-02');
  return root;
}

describe('T6: the Deja View theme', () => {
  test.todo('T6-1: near-black page with lighter rounded panels (by eye)');

  test('T6-2: a top bar shows DejaView followed by "Show Tracker", and no email address', async () => {
    for (const root of [await render(), await render('not json')]) {
      const bar = root.querySelector('header');
      expect(bar?.querySelector('strong')?.textContent).toBe('DejaView');
      expect(bar?.textContent).toBe('DejaView Show Tracker');
    }
  });

  test.todo('T6-3: headings in a centered small-capitals serif (by eye)');
  test.todo('T6-4: body and table in a clean sans-serif (by eye)');
  test.todo('T6-5: table and nudges in panels, dark Copy buttons (by eye)');
  test.todo('T6-6: no sideways scrolling of the page on a phone (by eye)');

  test('T6-7: every status is written out in words, never shown by color alone', async () => {
    const root = await render();
    const cells = [...root.querySelectorAll('tbody td')].map((cell) => cell.textContent);

    expect(cells).toEqual(['Ada', 'Pending', 'Late', 'No', 'Yes']);
  });
});
