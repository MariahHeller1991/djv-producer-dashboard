import { loadPerformers, loadShow, type Performer, type Show } from './load';
import { copyNudge, writeNudges, type LinkedNudge, type PerformerPaperwork } from './messages';
import { contractStatus } from './paperwork';
import { getStatus } from './status';
import { widgets } from './widgets';

const COLUMNS = ['Performer', 'Contract Status', 'Tech Form Status', 'W9 Received', 'Photo Received'];

/**
 * Draws the whole page from the data file's text, or the reason it can't.
 * `today` is "YYYY-MM-DD" and decides what is late.
 */
export function renderPage(root: HTMLElement, dataText: string, today: string): void {
  let show: Show;
  let rows: PerformerPaperwork[];
  let stats: HTMLElement;
  try {
    const performers = loadPerformers(dataText);
    show = loadShow(dataText);
    rows = performers.map((performer, index) => paperwork(performer, index + 1, show, today));
    stats = widgets(rows, show, today);
  } catch (error) {
    root.replaceChildren(header(), el('h1', 'The data file needs fixing'), el('p', (error as Error).message));
    return;
  }

  const nudges = writeNudges(rows, {
    name: show.name,
    techFormDue: inWords(show.techFormDue),
    contractDue: inWords(show.contractDue),
  });
  const complete = rows.filter(
    (row) => row.contract === 'Complete' && row.techForm === 'Complete' && row.w9 && row.photo,
  ).length;
  const list = el('ul');
  list.append(...nudges.map(nudgeRow));

  root.replaceChildren(
    header(),
    el('h1', show.name),
    el('p', `${complete} of ${rows.length} complete`),
    stats,
    el('h2', 'Performers'),
    table(rows),
    el('h2', nudges.length === 0 ? 'Everyone is in!' : `To nudge: ${nudges.length}`),
    list,
  );
}

function header(): HTMLElement {
  const bar = el('header');
  bar.append(el('strong', 'DejaView'), ' ', el('span', 'Show Tracker'));
  return bar;
}

// Missing paperwork is an error, so that it is never shown as "No" by mistake.
function paperwork(performer: Performer, row: number, show: Show, today: string): PerformerPaperwork {
  const received = (field: 'contract' | 'w9' | 'photo'): boolean => {
    const value = performer[field];
    if (value === undefined) throw new Error(`Row ${row}: "${field}" must be true or false.`);
    return value;
  };
  const status = (submitted: boolean, due: string) =>
    contractStatus({ submitted, excused: performer.excused }, today, due);

  return {
    name: performer.name,
    contract: status(received('contract'), show.contractDue),
    techForm: status(getStatus({ ...performer, excused: false }).status === 'Complete', show.techFormDue),
    w9: received('w9'),
    photo: received('photo'),
  };
}

// The wrapper scrolls, so a wide table never stretches the page on a phone.
function table(rows: PerformerPaperwork[]): HTMLDivElement {
  const head = el('thead');
  head.append(tableRow('th', COLUMNS));

  const body = el('tbody');
  for (const { name, contract, techForm, w9, photo } of rows) {
    const row = tableRow('td', [name, contract, techForm, yesNo(w9), yesNo(photo)]);
    row.dataset.performer = '';
    body.append(row);
  }

  const element = el('table');
  element.append(head, body);
  const wrapper = el('div');
  wrapper.className = 'table';
  wrapper.append(element);
  return wrapper;
}

function tableRow(tag: 'th' | 'td', values: string[]): HTMLTableRowElement {
  const row = el('tr');
  row.append(...values.map((value) => el(tag, value)));
  return row;
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** "2027-01-08" becomes "January 8". */
function inWords(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function nudgeRow(nudge: LinkedNudge): HTMLLIElement {
  const button = el('button', 'Copy');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await copyNudge(nudge);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copy failed: select the text instead';
    }
  });

  // writeNudges escapes everything that came from the data file.
  const message = el('p');
  message.innerHTML = nudge.html;

  const row = el('li');
  row.dataset.nudge = '';
  row.append(message, button);
  return row;
}

// Text is set with textContent, so nothing in the data file is read as HTML.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
