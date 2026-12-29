// Turns email into suggestions. Nothing from a message is kept except who and what kind.

export type ActionKind = 'reply' | 'props' | 'check-photo';

export type Action =
  | { name: string; kind: ActionKind }
  | { name: string; kind: 'paperwork'; needs: string[] };

export interface Message {
  threadId: string;
  /** Just the address. */
  from: string;
  sentAt: string;
  subject: string;
  body: string;
  /** File names. */
  attachments: string[];
}

export interface EmailConfig {
  /** Cast addresses and their show flow names. Keep the real list private. */
  addresses: Record<string, string>;
  me: string;
}

export interface EmailData {
  w9: string[];
  actions: Action[];
}

export function readEmails(messages: Message[], { addresses, me }: EmailConfig): EmailData {
  const cast = new Map(Object.entries(addresses).map(([address, name]) => [address.toLowerCase(), name]));
  const mine = messages.filter((m) => m.from.toLowerCase() === me.toLowerCase());
  const w9 = new Set<string>();
  const actions = new Map<string, Action>();
  const suggest = (name: string, kind: ActionKind) => actions.set(`${name} ${kind}`, { name, kind });

  for (const message of messages) {
    const name = cast.get(message.from.toLowerCase());
    if (!name) continue;

    if (message.attachments.some((file) => /w-?9.*\.pdf$/i.test(file))) w9.add(name);
    if (message.attachments.some((file) => /\.(jpe?g|png|heic|gif|webp)$/i.test(file))) suggest(name, 'check-photo');
    if (/\b(props?|apparatus)\b/i.test(`${message.subject}\n${message.body}`)) suggest(name, 'props');

    const answered = mine.some(
      (reply) => reply.threadId === message.threadId && Date.parse(reply.sentAt) > Date.parse(message.sentAt),
    );
    if (!answered) suggest(name, 'reply');
  }

  return { w9: [...w9], actions: [...actions.values()] };
}

export function paperworkActions(
  performers: { name: string; contract: boolean; techForm: boolean; w9: boolean; photo: boolean }[],
): Action[] {
  return performers.flatMap(({ name, contract, techForm, w9, photo }) => {
    const needs = [!contract && 'contract', !techForm && 'tech form', !w9 && 'W9', !photo && 'photo'].filter(
      (need): need is string => need !== false,
    );
    return needs.length > 0 ? [{ name, kind: 'paperwork' as const, needs }] : [];
  });
}

/** On any failure the previous data comes back unchanged, with a message safe to show in a public log. */
export async function syncEmails(
  previous: EmailData,
  fetchMessages: () => Promise<Message[]>,
  config: EmailConfig,
): Promise<{ data: EmailData; error?: string }> {
  try {
    const found = readEmails(await fetchMessages(), config);
    // A W9 stays received after its email is too old to be read.
    return { data: { w9: [...new Set([...previous.w9, ...found.w9])], actions: found.actions } };
  } catch {
    return { data: previous, error: 'Could not read email, so the last suggestions were kept.' };
  }
}
