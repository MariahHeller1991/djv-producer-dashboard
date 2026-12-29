import { describe, expect, test } from 'vitest';

// The people here are made up: this repository is public.
const SHOW_FLOW = [
  ['Concept', 'Modality ', 'Performer', 'Song'],
  ['One', 'Pole', 'Ada', 'Song A'],
  ['Two', 'Hoop', 'bea', 'TBD'],
  ['Three', 'Straps', 'Cy & Dee', ''],
  ['Four', 'Loops', 'ada and bea', ''],
  ['Group', 'Dance', '', 'Moo'],
  ['INTERMISSION'],
];
const TECH = [
  'Timestamp',
  'What is your full name?',
  'What is your stage name?',
  'Upload your music file as a .mp3 file',
  'Please provide a list of any equipment or props you will need',
  'Anything that the kittens will need to take on stage or off stage for you? ',
  'Do you have any specific lighting requests?',
  'What are your starting and ending positions for your piece? ',
  'Email Address',
];
const CONTRACT = [
  'What is your full legal name?',
  "IF YOU HAVEN'T YET: Please upload a promo photo",
  "IF YOU HAVEN'T YET: Please upload your W9.",
  'What is your stage name (leave blank if no stage name)?',
];
const ACT = ['What is your full name?', 'What is your stage name?', "Please upload a photo you'd like us to use", 'Upload your music file'];
const OVERRIDES = ['Form name', 'Performer', 'Excused', 'Also received'];

const tech = (fullName: string, stage: string, answers: string[] = []) => ['1/2', fullName, stage, ...answers];

const PREVIOUS = `{
  "show": { "name": "Dimension X", "techFormDue": "2027-01-01", "contractDue": "2027-01-08" },
  "performers": []
}
`;

interface Sheets {
  showFlow?: string[][];
  tech?: string[][];
  contracts?: string[][];
  acts?: string[][];
  overrides?: string[][];
}

// Imported inside each test so that every criterion reports its own result.
async function sync(sheets: Sheets = {}, previous = PREVIOUS) {
  const path = '../src/sync';
  const { syncData } = await import(/* @vite-ignore */ path);
  return syncData(
    {
      showFlow: sheets.showFlow ?? SHOW_FLOW,
      tech: [TECH, ...(sheets.tech ?? [])],
      contracts: [CONTRACT, ...(sheets.contracts ?? [])],
      acts: [ACT, ...(sheets.acts ?? [])],
      overrides: [OVERRIDES, ...(sheets.overrides ?? [])],
    },
    previous,
  ) as string;
}
const performers = async (sheets: Sheets = {}) => JSON.parse(await sync(sheets)).performers;
const find = async (name: string, sheets: Sheets) =>
  (await performers(sheets)).find((p: { name: string }) => p.name === name);

describe('T5: keeping the tracker up to date', () => {
  test('T5-1: everyone in the show flow appears once, and rows with no performer are skipped', async () => {
    expect((await performers()).map((p: { name: string }) => p.name)).toEqual(['Ada', 'Bea', 'Cy', 'Dee']);
  });

  test('T5-2: a non-blank form answer marks the item received, including "N/A"; a blank does not', async () => {
    const ada = await find('Ada', {
      showFlow: [SHOW_FLOW[0], ['One', 'Pole', 'Ada', '']],
      tech: [tech('Ada', '', ['', 'N/A', ' ', 'blue', ''])],
    });

    expect(ada.received).toEqual(['props', 'lighting']);
  });

  test('T5-3: a song in the show flow marks music received; blank or "TBD" does not', async () => {
    expect((await performers()).map((p: { received: string[] }) => p.received)).toEqual([['music'], [], [], []]);
  });

  test('T5-4: a response is matched even when the full name differs from the show flow name', async () => {
    const sheets = {
      contracts: [['Beatrice Example', 'link', '', '']],
      overrides: [['Beatrice Example', 'Bea', '', '']],
    };

    expect(await find('Bea', sheets)).toMatchObject({ contract: true, photo: true, w9: false });
  });

  test('T5-5: a response that cannot be matched stops the update and says which one, without the name', async () => {
    const stranger = { contracts: [['Ada', '', '', ''], ['Zed Stranger', '', '', '']] };

    await expect(sync(stranger)).rejects.toThrow(/contract responses, row 3/i);
    await expect(sync(stranger)).rejects.not.toThrow(/Zed/);
    // Marked "ignore", it no longer stops anything.
    await expect(sync({ ...stranger, overrides: [['Zed Stranger', 'ignore', '', '']] })).resolves.toContain('Ada');
  });

  test('T5-6: repeat submissions are combined, and a later blank does not erase an earlier answer', async () => {
    const ada = await find('Ada', {
      tech: [tech('Ada', '', ['', 'hoop', '', '', '']), tech('Ada', '', ['', '', '', 'red', ''])],
    });

    expect(ada.received).toEqual(['music', 'props', 'lighting']);
  });

  test('T5-7: items marked as received outside the form, and excused performers, stay that way', async () => {
    const cy = await find('Cy', { overrides: [['', 'Cy', 'yes', 'W9, photo, positions, contract']] });

    expect(cy).toEqual({ name: 'Cy', excused: true, received: ['positions'], contract: true, w9: true, photo: true });
  });

  test('T5-8: no emails, phone numbers, legal names or answer text are written', async () => {
    const text = await sync({
      tech: [[...tech('Adeline Example', 'Ada', ['link', 'my secret hoop', '555-0100', 'x', 'y']), 'a@example.com']],
      contracts: [['Adeline Example', 'link', 'link', 'Ada']],
    });

    expect(text).not.toMatch(/Adeline|secret|555|@|link/);
    expect(Object.keys(JSON.parse(text).performers[0])).toEqual(['name', 'excused', 'received', 'contract', 'w9', 'photo']);
  });

  test('T5-9: an unreadable sheet or renamed column fails with a clear message', async () => {
    await expect(sync({ showFlow: [['Concept', 'Act', 'Song']] })).rejects.toThrow(/show flow.*"Performer"/i);
    await expect(sync({ showFlow: [] })).rejects.toThrow(/show flow/i);
    await expect(sync({ showFlow: [SHOW_FLOW[0]] })).rejects.toThrow(/no performers/i);
  });

  test('T5-10: it runs daily and on demand, and the data changes only when the sheets do', async () => {
    const files = import.meta.glob('../.github/workflows/sync.yml', { query: '?raw', import: 'default', eager: true });
    const workflow = String(Object.values(files)[0] ?? '');
    expect(workflow).toMatch(/schedule:\s*\n\s*- cron: '\d+ \d+ \* \* \*'/);
    expect(workflow).toContain('workflow_dispatch');

    const first = await sync();
    expect(await sync({}, first)).toBe(first);
  });

  test('T5-11: the page shows when the data was last checked', async () => {
    const path = '../src/last-checked';
    const { lastCheckedText } = await import(/* @vite-ignore */ path);
    const reply = async () => ({ ok: true, json: async () => ({ workflow_runs: [{ updated_at: '2027-01-02T12:00:00Z' }] }) });

    expect(await lastCheckedText(reply)).toMatch(/^Last checked January 2/);
    expect(await lastCheckedText(async () => ({ ok: false, json: async () => ({}) }))).toBe('');
  });
});
