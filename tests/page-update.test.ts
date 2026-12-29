// @vitest-environment jsdom
import { describe, expect, test } from 'vitest';

const data = JSON.stringify({
  show: { name: 'Test Show', date: 'January 29, 2027', techFormDue: '2027-01-01', contractDue: '2027-01-08' },
  performers: [{ name: 'Ada', excused: false, received: [], contract: false, w9: false, photo: false }],
  actions: [{ name: 'Ada', kind: 'reply' }],
});

describe('T14: remove Suggested Actions', () => {
  test('T14-1: there is no "Suggested Actions" section, and the nudges are last on the page', async () => {
    const path = '../src/page';
    const { renderPage } = await import(/* @vite-ignore */ path);
    const root = document.createElement('div');

    renderPage(root, data, '2026-12-29');

    expect(root.textContent).not.toContain('Suggested Actions');
    expect(root.lastElementChild?.querySelector('[data-nudge]')).not.toBeNull();
  });
});
