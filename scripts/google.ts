// Runs only in the scheduled job, never in the web page.
import { createSign } from 'node:crypto';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';

export async function token(body: Record<string, string>): Promise<string> {
  const reply = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams(body) });
  if (!reply.ok) throw new Error(`Google sign-in failed (${reply.status}).`);
  return ((await reply.json()) as { access_token: string }).access_token;
}

/** A read-only token for the service account whose key file is given. */
export async function sheetsToken(keyJson: string): Promise<string> {
  const { client_email, private_key } = JSON.parse(keyJson);
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claim = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
    iss: client_email,
    scope: SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`;
  const signature = createSign('RSA-SHA256').update(claim).sign(private_key, 'base64url');
  return token({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claim}.${signature}` });
}

export async function get<T>(url: string, accessToken: string, what: string): Promise<T> {
  const reply = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!reply.ok) throw new Error(`Could not read ${what} (${reply.status}).`);
  return (await reply.json()) as T;
}
