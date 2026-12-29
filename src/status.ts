import { ITEMS, type Item, type Performer } from './load';

export type Status = 'Complete' | 'Missing items' | 'Excused';

/** Missing items are listed in the order of ITEMS. An excused performer has none. */
export function getStatus({ excused, received }: Performer): { status: Status; missing: Item[] } {
  if (excused) return { status: 'Excused', missing: [] };

  const missing = ITEMS.filter((item) => !received.includes(item));
  return { status: missing.length === 0 ? 'Complete' : 'Missing items', missing };
}

export function summarize(performers: Performer[]): Record<Status, number> {
  const counts: Record<Status, number> = { Complete: 0, 'Missing items': 0, Excused: 0 };
  for (const performer of performers) counts[getStatus(performer).status] += 1;
  return counts;
}
