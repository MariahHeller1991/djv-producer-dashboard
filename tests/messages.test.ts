import { afterEach, describe, expect, test, vi } from 'vitest';

// The people here are made up: this repository is public.
const SHOW = { name: 'Dimension X', techFormDue: 'January 1', contractDue: 'January 8' };

const CONTRACT_FORM =
  'https://docs.google.com/forms/d/e/1FAIpQLSejUwUDhxXzuOgf8f96kmFVX9UT3Xzky_sRulzOXOo_X-Sr9g/viewform';
const TECH_FORM =
  'https://docs.google.com/forms/d/e/1FAIpQLSdhjt8bmpqQCCwdrwomtyqaizDs7FnlPTsz5GuoZVgl0ABOrg/viewform';

type Status = 'Pending' | 'Late' | 'Excused Late' | 'Complete';

// A performer with nothing outstanding, except for what is overridden.
const person = (
  name: string,
  changes: Partial<{ contract: Status; techForm: Status; w9: boolean; photo: boolean }> = {},
) => ({
  name,
  contract: 'Complete' as Status,
  techForm: 'Complete' as Status,
  w9: true,
  photo: true,
  ...changes,
});

const everything = { contract: 'Pending', techForm: 'Late', w9: false, photo: false } as const;

// Imported inside each test so that every criterion reports its own result.
const messages = () => import('../src/messages');

async function messageFor(performer: ReturnType<typeof person>) {
  const { writeNudges } = await messages();
  return writeNudges([performer], SHOW)[0];
}

// Presses "copy" and returns what reached the clipboard, by type.
async function copy(performer: ReturnType<typeof person>) {
  const written: Record<string, Blob>[] = [];
  vi.stubGlobal(
    'ClipboardItem',
    class {
      constructor(public data: Record<string, Blob>) {}
    },
  );
  vi.stubGlobal('navigator', {
    clipboard: { write: async (items: { data: Record<string, Blob> }[]) => void written.push(items[0].data) },
  });
  const { copyNudge } = await messages();
  await copyNudge(await messageFor(performer));
  return {
    html: await written[0]['text/html'].text(),
    plain: await written[0]['text/plain'].text(),
  };
}

// Each link in the HTML as [text, address without any query].
const links = (html: string) =>
  [...html.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(([, href, text]) => [text, href.split('?')[0]]);

describe('T8: shorter nudges with links', () => {
  afterEach(() => void vi.unstubAllGlobals());

  test('T8-1: the message names only what is outstanding, not the individual tech items', async () => {
    const all = (await messageFor(person('Ada', everything))).text;
    for (const word of ['contract', 'tech form', 'W9', 'photo']) expect(all).toContain(word);
    expect(all).not.toMatch(/music|props|kitten|lighting|positions/i);

    const some = (await messageFor(person('Bea', { w9: false }))).text;
    expect(some).toContain('W9');
    expect(some).not.toMatch(/contract|tech form|photo/i);
  });

  test('T8-2: pasted into email or a document, each item links to its form', async () => {
    const { html } = await copy(person('Ada', everything));

    expect(links(html).sort()).toEqual(
      [
        ['contract', CONTRACT_FORM],
        ['tech form', TECH_FORM],
        ['W9', CONTRACT_FORM],
        ['photo', CONTRACT_FORM],
      ].sort(),
    );
  });

  test('T8-3: pasted as plain text, the full links still appear', async () => {
    const { plain } = await copy(person('Ada', everything));

    expect(plain).toContain(CONTRACT_FORM);
    expect(plain).toContain(TECH_FORM);
    expect(plain).not.toContain('<a');
  });

  test('T8-4: each message keeps the first name, show name and the due date for what is asked', async () => {
    const tech = (await messageFor(person('Ada Example', { techForm: 'Pending' }))).text;
    expect(tech).toContain('Ada');
    expect(tech).not.toContain('Example');
    expect(tech).toContain('Dimension X');
    expect(tech).toContain('January 1');
    expect(tech).not.toContain('January 8');

    const contract = (await messageFor(person('Bea', { contract: 'Pending' }))).text;
    expect(contract).toContain('January 8');
    expect(contract).not.toContain('January 1');

    const both = (await messageFor(person('Cy', { techForm: 'Pending', contract: 'Pending' }))).text;
    expect(both).toContain('January 1');
    expect(both).toContain('January 8');
  });

  test('T8-5: finished or excused things are never asked for, and nothing outstanding means no nudge', async () => {
    const { writeNudges } = await messages();

    const nudges = writeNudges(
      [
        person('Ada'),
        person('Bea', { techForm: 'Excused Late', contract: 'Excused Late' }),
        person('Cy', { contract: 'Excused Late', techForm: 'Late' }),
      ],
      SHOW,
    );

    expect(nudges.map((nudge) => nudge.name)).toEqual(['Cy']);
    expect(nudges[0].text).toContain('tech form');
    expect(nudges[0].text).not.toContain('contract');
  });
});
