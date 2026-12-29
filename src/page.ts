import { loadPerformers, loadShow, type Performer, type Show } from './load';
import { buildNudges, nudgeHeading, type Nudge } from './nudges';
import { getStatus, summarize } from './status';

/** Draws the whole page from the data file's text, or the reason it can't. */
export function renderPage(root: HTMLElement, dataText: string): void {
  let show: Show;
  let performers: Performer[];
  try {
    performers = loadPerformers(dataText);
    show = loadShow(dataText);
  } catch (error) {
    root.replaceChildren(el('h1', 'The data file needs fixing'), el('p', (error as Error).message));
    return;
  }

  const nudges = buildNudges(performers, show);
  root.replaceChildren(
    el('h1', show.name),
    el('p', `${summarize(performers).Complete} of ${performers.length} complete`),
    el('h2', 'Performers'),
    list(performers.map(performerRow)),
    el('h2', nudgeHeading(nudges)),
    list(nudges.map(nudgeRow)),
  );
}

function performerRow(performer: Performer): HTMLLIElement {
  const { status, missing } = getStatus(performer);
  const row = el('li');
  row.dataset.performer = '';
  row.append(el('strong', performer.name), ` — ${status}`);
  if (missing.length > 0) row.append(`: ${missing.join(', ')}`);
  return row;
}

function nudgeRow({ message }: Nudge): HTMLLIElement {
  const button = el('button', 'Copy');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Copy failed: select the text instead';
    }
  });

  const row = el('li');
  row.dataset.nudge = '';
  row.append(el('p', message), button);
  return row;
}

function list(rows: HTMLLIElement[]): HTMLUListElement {
  const ul = el('ul');
  ul.append(...rows);
  return ul;
}

// Text is set with textContent, so nothing in the data file is read as HTML.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
