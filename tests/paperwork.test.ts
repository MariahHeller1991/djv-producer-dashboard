import { describe, expect, test } from 'vitest';

// The people here are made up: this repository is public.
const CAST = ['Ada', 'Bea', 'Cy'];

// Column headings as they appear in the two response sheets.
const CONTRACT_HEADER = [
  'Timestamp',
  'What is your full legal name?',
  "IF YOU HAVEN'T YET: Please upload a promo photo you'd like us to use for materials!",
  "IF YOU HAVEN'T PROVIDED YET: What is your Venmo, Paypal, or Zelle information?",
  "IF YOU HAVEN'T YET: Please upload your W9. Fillable PDF can be dowloaded here. ",
  'What is your stage name (leave blank if no stage name)?',
];
const ACT_HEADER = [
  'Timestamp',
  'What is your full name?',
  'What is your stage name?',
  "Please upload a photo you'd like us to use for promo",
];

const contract = (fullName: string, { stage = '', photo = '', w9 = '', payment = '' } = {}) =>
  ['1/2/2027', fullName, photo, payment, w9, stage];
const act = (fullName: string, { stage = '', photo = '' } = {}) => ['1/2/2027', fullName, stage, photo];

const LINK = 'https://drive.google.com/open?id=abc';

// Imported inside each test so that every criterion reports its own result.
async function read(input: {
  contracts?: string[][];
  acts?: string[][];
  matches?: Record<string, string>;
  onFile?: { w9?: string[]; photo?: string[] };
}) {
  const { readPaperwork } = await import('../src/paperwork');
  return readPaperwork({
    cast: CAST,
    contractRows: [CONTRACT_HEADER, ...(input.contracts ?? [])],
    actRows: [ACT_HEADER, ...(input.acts ?? [])],
    // Full names that don't match a show flow name, and who they are.
    matches: input.matches ?? {},
    onFile: { w9: [], photo: [], ...input.onFile },
  });
}

describe('T9: contract status from the contract sheet', () => {
  test('T9-1: a performer who has submitted the Performer Contract & Offer form shows Complete', async () => {
    const { contractStatus } = await import('../src/paperwork');
    const { performers } = await read({
      // Ada is matched by the list of matches, Bea by their stage name.
      contracts: [contract('Adeline Example'), contract('Beatrice Example', { stage: 'Bea' })],
      matches: { 'Adeline Example': 'Ada' },
    });

    expect(performers.map((p) => p.contractSubmitted)).toEqual([true, true, false]);
    // Complete stays Complete after the due date.
    expect(contractStatus({ submitted: true, excused: false }, '2027-01-20', '2027-01-08')).toBe('Complete');
  });

  test('T9-2: without a submission it is Pending through January 8, then Late, or Excused Late if excused', async () => {
    const { contractStatus } = await import('../src/paperwork');
    const status = (today: string, excused = false) =>
      contractStatus({ submitted: false, excused }, today, '2027-01-08');

    expect(status('2026-12-29')).toBe('Pending');
    expect(status('2027-01-08')).toBe('Pending');
    expect(status('2027-01-09')).toBe('Late');
    expect(status('2027-01-09', true)).toBe('Excused Late');
    expect(status('2027-01-08', true)).toBe('Pending');
  });

  test('T9-3: a response that cannot be matched to a performer is reported, not dropped', async () => {
    const { performers, unmatched } = await read({
      contracts: [contract('Zed Stranger'), contract('Cy')],
    });

    expect(unmatched).toEqual(['Zed Stranger']);
    // The others are still read.
    expect(performers.find((p) => p.name === 'Cy')?.contractSubmitted).toBe(true);
  });
});

describe('T10: W9 and photo status', () => {
  test('T10-1: W9 is Yes if the contract sheet has an upload, or it is marked as already on file', async () => {
    const { performers } = await read({
      contracts: [contract('Ada', { w9: LINK }), contract('Bea')],
      onFile: { w9: ['Cy'] },
    });

    expect(performers.map((p) => p.w9)).toEqual([true, false, true]);
  });

  test('T10-2: photo is Yes if either sheet has an upload, or it is marked as already on file', async () => {
    const fromSheets = await read({
      contracts: [contract('Ada', { photo: LINK }), contract('Bea')],
      // Bea's blank contract answer must not hide this photo.
      acts: [act('Bea', { photo: LINK }), act('Cy')],
    });
    const marked = await read({ onFile: { photo: ['Cy'] } });

    expect(fromSheets.performers.map((p) => p.photo)).toEqual([true, true, false]);
    expect(marked.performers.map((p) => p.photo)).toEqual([false, false, true]);
  });

  test('T10-3: only yes or no is saved, never file links, legal names or payment details', async () => {
    const { performers } = await read({
      contracts: [contract('Adeline Example', { w9: LINK, photo: LINK, payment: '@adeline-pays' })],
      matches: { 'Adeline Example': 'Ada' },
    });

    // toStrictEqual rejects any extra field.
    expect(performers[0]).toStrictEqual({ name: 'Ada', contractSubmitted: true, w9: true, photo: true });
    expect(JSON.stringify(performers)).not.toMatch(/drive\.google|Adeline|pays/);
  });
});
