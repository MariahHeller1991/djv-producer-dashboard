export const ITEMS = ['music', 'props', 'kitten', 'lighting', 'positions'] as const;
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
  const data = parse(text);

  if (isObject(data)) {
    const unknownField = Object.keys(data).find((key) => key !== 'performers' && key !== 'show');
    if (unknownField !== undefined) {
      throw new Error(`The data file has an unknown field "${unknownField}".`);
    }
  }

  if (!isObject(data) || !Array.isArray(data.performers)) {
    throw new Error('The data file must contain a "performers" list.');
  }

  const performers = data.performers.map((entry: unknown, index) => readPerformer(entry, index + 1));
  rejectDuplicates(performers);
  return performers;
}

export interface Show {
  name: string;
  /** The date of the performance. */
  date?: string;
  dueDate: string;
}

/** Reads the "show" entry of the data file. */
export function loadShow(text: string): Show {
  const data = parse(text);
  const show = isObject(data) ? data.show : undefined;
  if (!isObject(show)) throw new Error('The data file must contain a "show" entry.');

  const unknownField = Object.keys(show).find((key) => !['name', 'date', 'dueDate'].includes(key));
  if (unknownField !== undefined) throw new Error(`The show has an unknown field "${unknownField}".`);

  const required = (field: string): string => {
    const value = show[field];
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`The show needs a "${field}".`);
    return value;
  };
  return {
    name: required('name'),
    dueDate: required('dueDate'),
    ...(show.date === undefined ? {} : { date: required('date') }),
  };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`The data file is not valid JSON: ${(error as Error).message}`);
  }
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

function rejectDuplicates(performers: Performer[]): void {
  const firstRows = new Map<string, number>();
  performers.forEach(({ name }, index) => {
    const key = name.trim().toLowerCase();
    const firstRow = firstRows.get(key);
    if (firstRow !== undefined) {
      throw new Error(`Row ${index + 1}: "${name.trim()}" is already listed in row ${firstRow}.`);
    }
    firstRows.set(key, index + 1);
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isItem(value: unknown): value is Item {
  return (ITEMS as readonly unknown[]).includes(value);
}
