import type { DocumentStatus } from './paperwork';

const CONTRACT_FORM =
  'https://docs.google.com/forms/d/e/1FAIpQLSejUwUDhxXzuOgf8f96kmFVX9UT3Xzky_sRulzOXOo_X-Sr9g/viewform';
const TECH_FORM =
  'https://docs.google.com/forms/d/e/1FAIpQLSdhjt8bmpqQCCwdrwomtyqaizDs7FnlPTsz5GuoZVgl0ABOrg/viewform';

export interface PerformerPaperwork {
  name: string;
  contract: DocumentStatus;
  techForm: DocumentStatus;
  w9: boolean;
  photo: boolean;
}

export interface ShowDates {
  name: string;
  techFormDue: string;
  /** W9 and photo are on the contract form, so they share its date. */
  contractDue: string;
}

export interface LinkedNudge {
  name: string;
  /** Plain text, with the full addresses underneath. */
  text: string;
  /** The same message, with each item linked to its form. */
  html: string;
}

interface Item {
  label: string;
  url: string;
  due: string;
}

/** Most outstanding first, then by name. Nobody with nothing outstanding is included. */
export function writeNudges(performers: PerformerPaperwork[], show: ShowDates): LinkedNudge[] {
  return performers
    .map((performer) => ({ name: performer.name, items: outstanding(performer, show) }))
    .filter(({ items }) => items.length > 0)
    .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name))
    .map(({ name, items }) => write(name, items, show.name));
}

/** Copies both versions; whatever it is pasted into picks the one it can show. */
export async function copyNudge({ text, html }: LinkedNudge): Promise<void> {
  await navigator.clipboard.write([
    new ClipboardItem({
      'text/plain': new Blob([text], { type: 'text/plain' }),
      'text/html': new Blob([html], { type: 'text/html' }),
    }),
  ]);
}

const wanted = (status: DocumentStatus) => status === 'Pending' || status === 'Late';

function outstanding(performer: PerformerPaperwork, show: ShowDates): Item[] {
  const onContractForm = (label: string): Item => ({ label, url: CONTRACT_FORM, due: show.contractDue });
  const items: Item[] = [];
  if (wanted(performer.contract)) items.push(onContractForm('contract'));
  if (wanted(performer.techForm)) items.push({ label: 'tech form', url: TECH_FORM, due: show.techFormDue });
  if (!performer.w9) items.push(onContractForm('W9'));
  if (!performer.photo) items.push(onContractForm('photo'));
  return items;
}

function write(name: string, items: Item[], showName: string): LinkedNudge {
  const firstName = name.trim().split(/\s+/)[0];

  // The same sentence twice: once as words, once with links.
  const message = (label: (item: Item) => string, clean: (value: string) => string) => {
    const byDate = [...new Set(items.map((item) => item.due))].map((due) => ({
      due,
      items: items.filter((item) => item.due === due),
    }));
    const request =
      byDate.length === 1
        ? `Please send ${items.length === 1 ? 'it' : 'them'} by ${clean(byDate[0].due)}.`
        : `Please send ${byDate
            .map((group) => `your ${joinWords(group.items.map((item) => item.label))} by ${clean(group.due)}`)
            .join(', and ')}.`;
    return `Hi ${clean(firstName)}! For ${clean(showName)}, I still need your ${joinWords(items.map(label))}. ${request} Thank you!`;
  };

  const addresses = [...new Set(items.map((item) => item.url))].map((url) => {
    const labels = joinWords(items.filter((item) => item.url === url).map((item) => item.label));
    return `${labels[0].toUpperCase()}${labels.slice(1)}: ${url}`;
  });

  return {
    name,
    text: [message((item) => item.label, (value) => value), '', ...addresses].join('\n'),
    html: message((item) => `<a href="${item.url}">${item.label}</a>`, escapeHtml),
  };
}

/** "a", "a and b", "a, b, and c" */
function joinWords(words: string[]): string {
  if (words.length < 3) return words.join(' and ');
  return `${words.slice(0, -1).join(', ')}, and ${words.at(-1)}`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
