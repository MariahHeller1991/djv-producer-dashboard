export type DocumentStatus = 'Pending' | 'Late' | 'Excused Late' | 'Complete';

/** Dates are "YYYY-MM-DD". Something is not late until the day after it is due. */
export function contractStatus(
  { submitted, excused }: { submitted: boolean; excused: boolean },
  today: string,
  dueDate: string,
): DocumentStatus {
  if (submitted) return 'Complete';
  if (today <= dueDate) return 'Pending';
  return excused ? 'Excused Late' : 'Late';
}

/** What is saved for each performer. Nothing else from the sheets is kept. */
export interface Paperwork {
  name: string;
  contractSubmitted: boolean;
  w9: boolean;
  photo: boolean;
}

interface Input {
  /** Names as the show flow has them. */
  cast: string[];
  /** Rows of each response sheet, the header row first. */
  contractRows: string[][];
  actRows: string[][];
  /** Full names that differ from the show flow name, and who they are. */
  matches: Record<string, string>;
  onFile: { w9: string[]; photo: string[] };
}

/** `unmatched` holds the names typed into the form, so show it to the producer and never save it. */
export function readPaperwork({ cast, contractRows, actRows, matches, onFile }: Input): {
  performers: Paperwork[];
  unmatched: string[];
} {
  const performers: Paperwork[] = cast.map((name) => ({
    name,
    contractSubmitted: false,
    w9: onFile.w9.includes(name),
    photo: onFile.photo.includes(name),
  }));
  const unmatched = new Set<string>();

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const matchedNames = Object.entries(matches);
  const find = (fullName: string, stageName: string): Paperwork | undefined => {
    const listed = matchedNames.find(([full]) => same(full, fullName))?.[1];
    const candidates = listed ? [listed] : [stageName, fullName];
    return performers.find((p) => candidates.some((candidate) => same(candidate, p.name)));
  };

  for (const row of responses(contractRows, ['full legal name', 'stage name', 'upload your W9', 'promo photo'])) {
    const [fullName, stageName, w9, photo] = row;
    const performer = find(fullName, stageName);
    if (!performer) {
      unmatched.add(fullName);
      continue;
    }
    performer.contractSubmitted = true;
    performer.w9 ||= w9 !== '';
    performer.photo ||= photo !== '';
  }

  for (const [fullName, stageName, photo] of responses(actRows, ['full name', 'stage name', 'upload a photo'])) {
    const performer = find(fullName, stageName);
    if (!performer) {
      unmatched.add(fullName);
      continue;
    }
    performer.photo ||= photo !== '';
  }

  return { performers, unmatched: [...unmatched] };
}

/** Picks the columns whose headings contain each phrase, so column order can change. */
function responses(rows: string[][], phrases: string[]): string[][] {
  const [header = [], ...data] = rows;
  const columns = phrases.map((phrase) => {
    const column = header.findIndex((heading) => heading.toLowerCase().includes(phrase.toLowerCase()));
    if (column === -1) throw new Error(`A response sheet has no "${phrase}" column.`);
    return column;
  });
  return (
    data
      // The Sheets API leaves off blank cells at the end of a row.
      .map((row) => columns.map((column) => (row[column] ?? '').trim()))
      .filter((values) => values.some((value) => value !== ''))
  );
}
