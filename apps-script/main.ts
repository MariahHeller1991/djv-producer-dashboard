// The only code that touches Google. The rules live in src/digest.ts, where they are tested.
import { writeDigest } from '../src/digest';

declare const SpreadsheetApp: any;
declare const ScriptApp: any;
declare const Utilities: any;
declare const MailApp: any;
declare const Session: any;
declare const PropertiesService: any;

function compose(): { subject: string; body: string } {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = file.getSheetByName('Roadmap 2027');
  if (!sheet) throw new Error('There is no tab named "Roadmap 2027".');
  const zone = file.getSpreadsheetTimeZone();
  const day = (date: Date) => Utilities.formatDate(date, zone, 'yyyy-MM-dd');
  const rows = sheet
    .getDataRange()
    .getValues()
    .map((row: unknown[]) => row.map((cell) => (cell instanceof Date ? day(cell) : cell)));
  const { subject, text } = writeDigest(rows, day(new Date()));
  return { subject, body: `${text}\n\nUpdate statuses in the roadmap:\n${file.getUrl()}` };
}

/** Sends the email to you only, to check it. */
export function preview(): void {
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), ...compose() });
}

export function send(): void {
  // Set in Project Settings, so that no addresses are kept in the code.
  const to = PropertiesService.getScriptProperties().getProperty('DIGEST_TO');
  if (!to) throw new Error('Add a script property named DIGEST_TO with the addresses, separated by commas.');
  MailApp.sendEmail({ to, ...compose() });
}

/** Run once: sends the email every Monday around 8 a.m. */
export function schedule(): void {
  const done = ScriptApp.getProjectTriggers().some((t: any) => t.getHandlerFunction() === 'sendRoadmapEmail');
  if (done) return;
  ScriptApp.newTrigger('sendRoadmapEmail').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).create();
}
