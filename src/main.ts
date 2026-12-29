import data from './data.json?raw';
import { renderPage } from './page';
import './style.css';

// Imported as raw text, so a typo shows on the page instead of breaking the build.
renderPage(document.querySelector<HTMLElement>('#app')!, data);
