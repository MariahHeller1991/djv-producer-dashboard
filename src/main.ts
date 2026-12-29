import data from './data.json?raw';
import { lastCheckedText } from './last-checked';
import { renderPage } from './page';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import './style.css';

// Imported as raw text, so a typo shows on the page instead of breaking the build.
// The visitor's own date, as "YYYY-MM-DD".
const today = new Date().toLocaleDateString('en-CA');

renderPage(document.querySelector<HTMLElement>('#app')!, data, today);

lastCheckedText().then((text) => {
  if (!text) return;
  const note = document.createElement('p');
  note.textContent = text;
  document.querySelector('#app header')?.after(note);
});
