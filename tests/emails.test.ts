import { describe, expect, test } from 'vitest';

// The people and messages here are made up: this repository is public.
const ME = 'producer@example.com';
// Cast addresses and their show flow names. The real list must never be committed.
const ADDRESSES = { 'ada@example.com': 'Ada', 'bea@example.com': 'Bea' };

const mail = (from: string, { thread = 't1', sentAt = '2027-01-02T10:00:00Z', subject = 'Hi', body = '', attachments = [] as string[] } = {}) => ({
  threadId: thread,
  from,
  sentAt,
  subject,
  body,
  attachments,
});

// The path is in a variable so a missing module fails each test, not the whole file.
async function emails() {
  const path = '../src/emails';
  return import(/* @vite-ignore */ path);
}
const read = async (messages: ReturnType<typeof mail>[]) =>
  (await emails()).readEmails(messages, { addresses: ADDRESSES, me: ME });

describe('T11: email updates and suggested actions', () => {
  test('T11-1: only mail from cast members is used; everything else is ignored', async () => {
    const result = await read([
      mail('stranger@example.com', { body: 'About the props', attachments: ['W9.pdf', 'me.jpg'] }),
    ]);

    expect(result).toEqual({ w9: [], actions: [] });
  });

  test('T11-2: a PDF named W9 or W-9 from a cast member marks their W9 received, and nothing else is marked', async () => {
    const result = await read([
      mail('ada@example.com', { thread: 'a', attachments: ['Ada_W-9.PDF'] }),
      mail('bea@example.com', { thread: 'b', attachments: ['invoice.pdf', 'w9 photo.jpg'] }),
    ]);

    expect(result.w9).toEqual(['Ada']);
  });

  test('T11-3: an image attachment suggests checking for a photo, and does not mark it received', async () => {
    const result = await read([mail('ada@example.com', { attachments: ['promo.jpg'] })]);

    expect(result.actions).toContainEqual({ name: 'Ada', kind: 'check-photo' });
    expect(result).not.toHaveProperty('photo');
  });

  test('T11-4: an email from a cast member with no later reply from me suggests replying, once per person', async () => {
    const result = await read([
      mail('ada@example.com', { thread: 'a1' }),
      mail('ada@example.com', { thread: 'a2' }),
      mail('bea@example.com', { thread: 'b', sentAt: '2027-01-02T10:00:00Z' }),
      mail(ME, { thread: 'b', sentAt: '2027-01-02T11:00:00Z' }),
    ]);

    expect(result.actions.filter((a: { kind: string }) => a.kind === 'reply')).toEqual([{ name: 'Ada', kind: 'reply' }]);
  });

  test('T11-5: an email from a cast member that mentions a prop or apparatus suggests securing props', async () => {
    const result = await read([
      mail('ada@example.com', { thread: 'a', body: 'Can you rent the apparatus?' }),
      mail('bea@example.com', { thread: 'b', body: 'Please send this to the proper person.' }),
    ]);

    expect(result.actions.filter((a: { kind: string }) => a.kind === 'props')).toEqual([{ name: 'Ada', kind: 'props' }]);
  });

  test('T11-6: outstanding paperwork is suggested for each performer who has any', async () => {
    const { paperworkActions } = await emails();

    const actions = paperworkActions([
      { name: 'Ada', contract: true, techForm: false, w9: false, photo: true },
      { name: 'Bea', contract: true, techForm: true, w9: true, photo: true },
    ]);

    expect(actions).toEqual([{ name: 'Ada', kind: 'paperwork', needs: ['tech form', 'W9'] }]);
  });

  test('T11-9: no subject, body, email address, file name or legal name is kept', async () => {
    const result = await read([
      mail('ada@example.com', {
        subject: 'Secret subject',
        body: 'Adeline Example here, about my prop',
        attachments: ['Adeline_W9.pdf', 'Adeline.jpg'],
      }),
    ]);

    expect(JSON.stringify(result)).not.toMatch(/Secret|Adeline|@|\.pdf|\.jpg/i);
    for (const action of result.actions) expect(Object.keys(action)).toEqual(['name', 'kind']);
  });

  test('T11-10: if email cannot be read, the last good data is kept and the failure is reported', async () => {
    const { syncEmails } = await emails();
    const previous = { w9: ['Ada'], actions: [{ name: 'Bea', kind: 'reply' }] };
    const failing = async () => {
      throw new Error('sign-in expired for producer@example.com');
    };

    const result = await syncEmails(previous, failing, { addresses: ADDRESSES, me: ME });

    expect(result.data).toEqual(previous);
    expect(result.error).toMatch(/could not read email/i);
    expect(result.error).not.toContain('@');
  });

  // Checked by hand once it is set up: a unit test cannot see the schedule or the access granted.
  test.todo('T11-11: email is read by the scheduled sync with read-only access, never by the web page');
});
