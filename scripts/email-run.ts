import { readFileSync, writeFileSync } from 'node:fs';
import { syncEmails, type Message } from '../src/emails';
import { loadPerformers } from '../src/load';
import { writeData } from '../src/sync';
import { get, token } from './google';

const DATA = 'src/data.json';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

interface Part {
  mimeType: string;
  filename?: string;
  body?: { data?: string };
  parts?: Part[];
}

const flatten = (part: Part): Part[] => [part, ...(part.parts ?? []).flatMap(flatten)];

// Read-only: the refresh token is granted the gmail.readonly scope and nothing else.
async function fetchMail(access: string, addresses: string[]): Promise<Message[]> {
  const cast = addresses.join(' OR ');
  const query = encodeURIComponent(`newer_than:60d (from:(${cast}) OR from:me)`);
  const ids: string[] = [];
  let page = '';
  do {
    const list = await get<{ messages?: { id: string }[]; nextPageToken?: string }>(
      `${API}/messages?maxResults=500&q=${query}&pageToken=${page}`,
      access,
      'email',
    );
    ids.push(...(list.messages ?? []).map((m) => m.id));
    page = list.nextPageToken ?? '';
  } while (page);

  const messages: Message[] = [];
  for (const id of ids) {
    const mail = await get<{ threadId: string; internalDate: string; payload: Part & { headers: { name: string; value: string }[] } }>(
      `${API}/messages/${id}?format=full`,
      access,
      'email',
    );
    const header = (name: string) => mail.payload.headers.find((h) => h.name.toLowerCase() === name)?.value ?? '';
    const parts = flatten(mail.payload);
    const from = header('from');
    messages.push({
      threadId: mail.threadId,
      from: /<([^>]+)>/.exec(from)?.[1] ?? from.trim(),
      sentAt: new Date(Number(mail.internalDate)).toISOString(),
      subject: header('subject'),
      body: parts
        .filter((p) => p.mimeType === 'text/plain' && !p.filename && p.body?.data)
        .map((p) => Buffer.from(p.body!.data!, 'base64url').toString())
        .join('\n')
        // Leave out quoted replies, which repeat other people's words.
        .replace(/^>.*$/gm, ''),
      attachments: parts.map((p) => p.filename ?? '').filter(Boolean),
    });
  }
  return messages;
}

export async function run(): Promise<void> {
  const env = (name: string) => process.env[name] ?? '';
  const data = JSON.parse(readFileSync(DATA, 'utf8'));
  const previous = { w9: data.emailW9 ?? [], actions: data.actions ?? [] };

  let access = '';
  let config = { addresses: {} as Record<string, string>, me: '' };
  try {
    config.addresses = JSON.parse(env('CAST_ADDRESSES'));
    access = await token({
      grant_type: 'refresh_token',
      client_id: env('GMAIL_CLIENT_ID'),
      client_secret: env('GMAIL_CLIENT_SECRET'),
      refresh_token: env('GMAIL_REFRESH_TOKEN'),
    });
    config.me = (await get<{ emailAddress: string }>(`${API}/profile`, access, 'email')).emailAddress;
  } catch {
    throw new Error('Could not read email, so the last suggestions were kept. Check the email secrets.');
  }

  const result = await syncEmails(previous, () => fetchMail(access, Object.keys(config.addresses)), config);
  if (result.error) throw new Error(result.error);

  const next = writeData({
    ...data,
    performers: data.performers.map((p: { name: string; w9: boolean }) => ({
      ...p,
      w9: p.w9 || result.data.w9.includes(p.name),
    })),
    emailW9: result.data.w9,
    actions: result.data.actions,
  });
  loadPerformers(next);
  writeFileSync(DATA, next);
}
