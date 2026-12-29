import type { PerformerPaperwork } from './messages';
import type { DocumentStatus } from './paperwork';

interface Dates {
  /** The performance, written like "January 29, 2027". */
  date?: string;
  /** Due dates are "YYYY-MM-DD". */
  techFormDue: string;
  contractDue: string;
}

const SLICES = ['Complete', 'Pending', 'Late', 'Excused Late'] as const;
const SOON_DAYS = 3;

/** The four stat panels, built from the same rows and date as the table. */
export function widgets(rows: PerformerPaperwork[], show: Dates, today: string): HTMLDivElement {
  const items = rows.map((row) => itemsFor(row, show, today));
  const open = (status: DocumentStatus) => status === 'Pending' || status === 'Late';

  const openTasks = items.flat().filter((item) => open(item.status)).length;
  const followUps = items.filter((list) =>
    list.some((item) => open(item.status) && daysBetween(today, item.due) <= SOON_DAYS),
  ).length;

  const wrapper = document.createElement('div');
  wrapper.className = 'widgets';
  wrapper.append(
    statusWidget(items.map((list) => overall(list.map((item) => item.status)))),
    widget('days', 'Days to show', figure(countdown(show.date, today))),
    widget('tasks', 'Open tasks', figure(String(openTasks))),
    widget('follow-ups', 'Follow-ups due', figure(String(followUps))),
  );
  return wrapper;
}

// Being excused covers the contract and tech form only.
function itemsFor(row: PerformerPaperwork, show: Dates, today: string) {
  const upload = (received: boolean): DocumentStatus =>
    received ? 'Complete' : today > show.contractDue ? 'Late' : 'Pending';
  return [
    { status: row.contract, due: show.contractDue },
    { status: row.techForm, due: show.techFormDue },
    { status: upload(row.w9), due: show.contractDue },
    { status: upload(row.photo), due: show.contractDue },
  ];
}

function overall(statuses: DocumentStatus[]): DocumentStatus {
  if (statuses.every((status) => status === 'Complete')) return 'Complete';
  if (statuses.includes('Late')) return 'Late';
  return statuses.includes('Excused Late') ? 'Excused Late' : 'Pending';
}

function countdown(date: string | undefined, today: string): string {
  if (date === undefined) return 'Not set';
  const days = daysBetween(today, isoDate(date));
  if (days === 0) return 'Show day';
  return days < 0 ? 'Show has passed' : String(days);
}

function isoDate(written: string): string {
  const [, month, day, year] = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(written.trim()) ?? [];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const index = months.indexOf(month);
  if (index === -1) throw new Error('The show\'s "date" must be written like January 29, 2027.');
  return `${year}-${String(index + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
}

const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

function statusWidget(statuses: DocumentStatus[]): HTMLElement {
  const counts = SLICES.map((label) => ({ label, count: statuses.filter((s) => s === label).length })).filter(
    (slice) => slice.count > 0,
  );

  const svg = (tag: string, attributes: Record<string, string | number>) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
    return element;
  };
  const chart = svg('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' });
  const legend = document.createElement('ul');
  const className = (label: string) => `slice-${label.toLowerCase().replace(' ', '-')}`;

  let start = 0;
  for (const { label, count } of counts) {
    // A thick stroke on a small circle fills it, so each dash is a wedge.
    const share = (count / statuses.length) * 100;
    chart.append(
      svg('circle', {
        'data-slice': label,
        class: className(label),
        cx: 32,
        cy: 32,
        r: 16,
        fill: 'none',
        'stroke-width': 32,
        pathLength: 100,
        'stroke-dasharray': `${share} ${100 - share}`,
        'stroke-dashoffset': -start,
      }),
    );
    start += share;

    const entry = document.createElement('li');
    entry.className = className(label);
    entry.textContent = `${label}: ${count}`;
    legend.append(entry);
  }

  return widget('status', 'Status', chart, legend);
}

function figure(value: string): HTMLParagraphElement {
  const element = document.createElement('p');
  element.className = 'figure';
  element.textContent = value;
  return element;
}

function widget(name: string, title: string, ...content: Element[]): HTMLElement {
  const panel = document.createElement('div');
  panel.dataset.widget = name;
  const heading = document.createElement('h3');
  heading.textContent = title;
  // The space keeps the title and value apart when the panel is read as text.
  panel.append(heading, ' ', ...content);
  return panel;
}
