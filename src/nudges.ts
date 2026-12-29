import type { Item, Performer } from './load';
import { getStatus } from './status';

const WORDS: Record<Item, string> = {
  music: 'your music',
  props: 'your props',
  kitten: 'your kitten',
  lighting: 'your lighting notes',
  positions: 'your positions',
};

export interface Nudge {
  name: string;
  missing: Item[];
  message: string;
}

export function buildNudges(performers: Performer[], show: { name: string; dueDate: string }): Nudge[] {
  return performers
    .map((performer) => ({ name: performer.name, ...getStatus(performer) }))
    .filter(({ status }) => status === 'Missing items')
    .sort((a, b) => b.missing.length - a.missing.length || a.name.localeCompare(b.name))
    .map(({ name, missing }) => {
      const firstName = name.trim().split(/\s+/)[0];
      const items = joinWords(missing.map((item) => WORDS[item]));
      return {
        name,
        missing,
        message: `Hi ${firstName}! For ${show.name}, I still need ${items}. Please send everything over by ${show.dueDate}. Thank you!`,
      };
    });
}

export function nudgeHeading(nudges: Nudge[]): string {
  return nudges.length === 0 ? 'Everyone is in!' : `To nudge: ${nudges.length}`;
}

/** "a", "a and b", "a, b, and c" */
function joinWords(words: string[]): string {
  if (words.length < 3) return words.join(' and ');
  return `${words.slice(0, -1).join(', ')}, and ${words.at(-1)}`;
}
