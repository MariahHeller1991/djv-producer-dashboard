const ITEMS = ['music', 'props', 'kitten', 'lighting', 'positions'] as const;
const FIELDS = ['name', 'excused', 'received'];

export type Item = (typeof ITEMS)[number];

export interface Performer {
  name: string;
  excused: boolean;
  received: Item[];
}

/**
 * Reads the text of the data file. Throws on the first mistake, so a wrong file
 * is never partly loaded. "Row" is the performer's position, starting at 1.
 */
export function loadPerformers(text: string): Performer[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`The data file is not valid JSON: ${(error as Error).message}`);
  }

  if (!isObject(data) || !Array.isArray(data.performers)) {
    throw new Error('The data file must contain a "performers" list.');
  }

  return data.performers.map((entry: unknown, index) => readPerformer(entry, index + 1));
}

function readPerformer(entry: unknown, row: number): Performer {
  const fail = (problem: string): never => {
    throw new Error(`Row ${row}: ${problem}`);
  };

  if (!isObject(entry)) return fail('this is not a performer entry.');

  const unknownField = Object.keys(entry).find((key) => !FIELDS.includes(key));
  if (unknownField !== undefined) fail(`unknown field "${unknownField}".`);

  const { name, excused, received } = entry;
  if (typeof name !== 'string' || name.trim() === '') return fail('the performer has no name.');
  if (typeof excused !== 'boolean') return fail('"excused" must be true or false.');
  if (!Array.isArray(received)) return fail('"received" must be a list of items.');

  const items = received.map((item: unknown) =>
    isItem(item) ? item : fail(`unknown item "${String(item)}".`),
  );

  return { name, excused, received: [...new Set(items)] };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isItem(value: unknown): value is Item {
  return (ITEMS as readonly unknown[]).includes(value);
}
