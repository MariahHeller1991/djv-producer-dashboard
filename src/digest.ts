// Turns the roadmap's rows into the Monday email. Dates are "YYYY-MM-DD" text.

const WINDOW_DAYS = 14;
const NO_OWNER = 'No owner yet';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface Milestone {
  show: string;
  task: string;
  due: string;
  owners: string[];
}

export function writeDigest(rows: unknown[][], today: string): { subject: string; text: string } {
  const open = readOpen(rows);
  const last = new Date(`${today}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() + WINDOW_DAYS);
  const cutOff = last.toISOString().slice(0, 10);

  const sections: [string, Milestone[]][] = [
    ['Overdue', open.filter((m) => m.due && m.due < today)],
    [`Next ${WINDOW_DAYS} days`, open.filter((m) => m.due >= today && m.due <= cutOff)],
    ['Needs a date', open.filter((m) => !m.due)],
  ];
  const owners = [...new Set(sections.flatMap(([, list]) => list.flatMap((m) => m.owners)))].sort(
    (a, b) => Number(a === NO_OWNER) - Number(b === NO_OWNER) || a.localeCompare(b),
  );

  const blocks = owners.map((owner) => {
    const lines = [owner];
    for (const [heading, list] of sections) {
      const mine = list.filter((m) => m.owners.includes(owner)).sort((a, b) => a.due.localeCompare(b.due));
      if (mine.length === 0) continue;
      lines.push(`  ${heading}`);
      for (const m of mine) lines.push(`    ${[shortDate(m.due), m.show, m.task].filter(Boolean).join(' · ')}`);
    }
    return lines.join('\n');
  });

  return {
    subject: `DejaView roadmap: ${sections[0][1].length} overdue, ${sections[1][1].length} due soon`,
    text: blocks.join('\n\n') || `Nothing overdue or due in the next ${WINDOW_DAYS} days.`,
  };
}

/** Every milestone not marked Done. A row with a show type starts a new show. */
function readOpen(rows: unknown[][]): Milestone[] {
  const cells = rows.map((row) => row.map((cell) => String(cell ?? '').trim()));
  const top = cells.findIndex((row) => row[0] === 'Show / Milestone');
  if (top < 0) throw new Error('Roadmap: the "Show / Milestone" heading is missing.');
  const column = (name: string) => {
    const index = cells[top].indexOf(name);
    if (index < 0) throw new Error(`Roadmap: the "${name}" column is missing.`);
    return index;
  };
  const [type, due, owner, status] = ['Show type', 'Due', 'Owner', 'Status'].map(column);

  let show = '';
  const open: Milestone[] = [];
  for (const row of cells.slice(top + 1)) {
    if (!row[0]) continue;
    if (row[type]) {
      show = row[0];
    } else if (show && !/^done$/i.test(row[status] ?? '')) {
      open.push({ show, task: row[0], due: isDate(row[due]) ? row[due] : '', owners: names(row[owner]) });
    }
  }
  return open;
}

/** "Riah/Luna" is two people; "riah" and "Riah" are one. */
function names(cell = ''): string[] {
  const found = cell
    .split(/\/|,|&|\band\b/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => name[0].toUpperCase() + name.slice(1));
  return found.length > 0 ? [...new Set(found)] : [NO_OWNER];
}

const isDate = (value = '') => /^\d{4}-\d{2}-\d{2}$/.test(value);

const shortDate = (date: string) =>
  date ? `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8))}` : '';
