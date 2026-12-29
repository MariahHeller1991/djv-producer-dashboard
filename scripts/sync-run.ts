import { readFileSync, writeFileSync } from 'node:fs';
import { syncData } from '../src/sync';
import { get, sheetsToken } from './google';

const DATA = 'src/data.json';

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`The ${name} secret is not set.`);
  return value;
}

export async function run(): Promise<void> {
  const access = await sheetsToken(setting('GOOGLE_SERVICE_ACCOUNT'));
  const rows = async (idName: string, tab: string, what: string) => {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${setting(idName)}/values/${encodeURIComponent(`'${tab}'`)}`;
    return (await get<{ values?: string[][] }>(url, access, what)).values ?? [];
  };

  const previous = readFileSync(DATA, 'utf8');
  const next = syncData(
    {
      showFlow: await rows('SHOW_FLOW_SHEET', 'Show Flow ', 'the show flow'),
      overrides: await rows('SHOW_FLOW_SHEET', 'Tracker Overrides', 'the overrides tab'),
      tech: await rows('TECH_SHEET', 'Form Responses 1', 'the tech form responses'),
      contracts: await rows('CONTRACT_SHEET', 'Form Responses 1', 'the contract responses'),
      acts: await rows('ACT_SHEET', 'Form Responses 1', 'the act submissions'),
    },
    previous,
  );
  if (next !== previous) writeFileSync(DATA, next);
  console.log(next === previous ? 'No changes.' : 'Data file updated.');
}
