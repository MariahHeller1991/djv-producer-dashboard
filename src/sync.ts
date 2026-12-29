import { ITEMS, loadPerformers, type Item } from './load';
import { readPaperwork } from './paperwork';

/** The rows of each sheet or tab, the header row first. */
export interface Sheets {
  showFlow: string[][];
  tech: string[][];
  contracts: string[][];
  acts: string[][];
  overrides: string[][];
}

/**
 * Builds the new data file text from the sheets. Throws rather than guess, so the
 * old file stays. Error messages end up in public logs: they never quote a response.
 */
export function syncData(sheets: Sheets, previous: string): string {
  const cast = readCast(sheets.showFlow);
  const overrides = table(sheets.overrides, 'Overrides', ['form name', 'performer', 'excused', 'also received']);

  const listed = new Map(
    overrides.rows.filter(([form, to]) => form && to).map(([form, to]) => [key(form), to]),
  );
  const castName = new Map(cast.map(({ name }) => [key(name), name]));

  /** Who a response is from. An empty list means "ignore". */
  const match = (names: string[], where: string): string[] => {
    for (const name of names) {
      const to = listed.get(key(name));
      if (to && key(to) === 'ignore') return [];
      const people = splitNames(to ?? name).map((n) => castName.get(key(n)));
      if (people.length > 0 && people.every((n) => n !== undefined)) return people as string[];
    }
    throw new Error(`${where} could not be matched to a performer. Add the name to the overrides tab.`);
  };

  const performers = cast.map(({ name, song }) => ({
    name,
    excused: false,
    received: new Set<Item>(song ? ['music'] : []),
  }));
  const person = (name: string) => performers.find((p) => p.name === name)!;

  const tech = table(sheets.tech, 'Tech form responses', [
    'full name',
    'stage name',
    'upload your music',
    'equipment or props',
    'kittens',
    'lighting',
    'starting and ending positions',
  ]);
  tech.rows.forEach(([fullName, stage, ...answers], index) => {
    if (!fullName && !stage) return;
    for (const name of match([fullName, stage], `Tech form responses, row ${index + 2},`)) {
      ITEMS.forEach((item, i) => answers[i] && person(name).received.add(item));
    }
  });

  // Turn each contract and act response into one per performer it belongs to.
  const contracts = table(sheets.contracts, 'Contract responses', [
    'full legal name',
    'stage name',
    'upload your W9',
    'promo photo',
  ]);
  const contractRows = contracts.rows.flatMap(([fullName, stage, w9, photo], index) =>
    !fullName && !stage
      ? []
      : match([fullName, stage], `Contract responses, row ${index + 2},`).map((name) => ['', name, w9, photo]),
  );
  const acts = table(sheets.acts, 'Act submission responses', [
    'full name',
    'stage name',
    'upload a photo',
    'upload your music',
  ]);
  const actRows = acts.rows.flatMap(([fullName, stage, photo, music], index) => {
    if (!fullName && !stage) return [];
    return match([fullName, stage], `Act submission responses, row ${index + 2},`).map((name) => {
      if (music) person(name).received.add('music');
      return ['', name, photo];
    });
  });

  const extra = { w9: [] as string[], photo: [] as string[], contract: [] as string[] };
  overrides.rows.forEach(([, to, excused, also], index) => {
    if (!excused && !also) return;
    for (const name of match([to], `Overrides, row ${index + 2},`)) {
      if (/^(yes|true)$/i.test(excused)) person(name).excused = true;
      for (const thing of also.split(',').map(key).filter(Boolean)) {
        const item = ITEMS.find((i) => i === thing);
        if (item) person(name).received.add(item);
        else if (thing === 'w9' || thing === 'photo' || thing === 'contract') extra[thing].push(name);
        else throw new Error(`Overrides, row ${index + 2}: "Also received" has a word that is not recognised.`);
      }
    }
  });

  const old = JSON.parse(previous);
  const emailW9: string[] = old.emailW9 ?? [];
  const paperwork = readPaperwork({
    cast: cast.map((c) => c.name),
    contractRows: [['full legal name', 'stage name', 'upload your W9', 'promo photo'], ...contractRows],
    actRows: [['full name', 'stage name', 'upload a photo'], ...actRows],
    matches: {},
    onFile: { w9: [...extra.w9, ...emailW9], photo: extra.photo },
  }).performers;

  const next = writeData({
    ...old,
    performers: performers.map(({ name, excused, received }, i) => ({
      name,
      excused,
      received: ITEMS.filter((item) => received.has(item)),
      contract: paperwork[i].contractSubmitted || extra.contract.includes(name),
      w9: paperwork[i].w9,
      photo: paperwork[i].photo,
    })),
  });
  loadPerformers(next); // Never write a file the page would reject.
  return next;
}

/** One performer to a line, so that changes are easy to read. */
export function writeData(data: Record<string, unknown> & { performers: unknown[] }): string {
  const fields = Object.entries(data).map(([name, value]) => {
    const text =
      name === 'performers' && data.performers.length > 0
        ? `[\n${data.performers.map((p) => `    ${JSON.stringify(p)}`).join(',\n')}\n  ]`
        : JSON.stringify(value);
    return `  ${JSON.stringify(name)}: ${text}`;
  });
  return `{\n${fields.join(',\n')}\n}\n`;
}

/** Everyone in the show flow, once each, with whether any of their acts has a song. */
function readCast(rows: string[][]): { name: string; song: boolean }[] {
  const cast = new Map<string, { name: string; song: boolean }>();
  for (const [performer, song] of table(rows, 'Show flow', ['performer', 'song']).rows) {
    for (const name of splitNames(performer)) {
      const entry = cast.get(key(name)) ?? { name: name[0].toUpperCase() + name.slice(1), song: false };
      entry.song ||= song !== '' && key(song) !== 'tbd';
      cast.set(key(name), entry);
    }
  }
  if (cast.size === 0) throw new Error('The show flow has no performers.');
  return [...cast.values()];
}

/** Picks columns by a phrase in their heading, so their order can change. */
function table(rows: string[][], sheet: string, phrases: string[]): { rows: string[][] } {
  const header = rows[0];
  if (!header) throw new Error(`${sheet}: the sheet could not be read or is empty.`);
  const columns = phrases.map((phrase) => {
    const column = header.findIndex((heading) => heading.toLowerCase().includes(phrase.toLowerCase()));
    const label = phrase === 'performer' ? 'Performer' : phrase;
    if (column === -1) throw new Error(`${sheet}: there is no "${label}" column.`);
    return column;
  });
  return { rows: rows.slice(1).map((row) => columns.map((column) => (row[column] ?? '').trim())) };
}

const splitNames = (value: string) =>
  value
    .split(/\s*(?:&|,|\band\b)\s*/i)
    .map((name) => name.trim())
    .filter(Boolean);

const key = (value: string) => value.trim().toLowerCase();
