const RUNS =
  'https://api.github.com/repos/MariahHeller1991/djv-producer-dashboard/actions/workflows/sync.yml/runs?status=success&per_page=1';

type Fetch = (url: string) => Promise<{ ok: boolean; json: () => Promise<any> }>;

/** When the sheets were last read successfully, or "" if that isn't known. */
export async function lastCheckedText(get: Fetch = fetch): Promise<string> {
  try {
    const reply = await get(RUNS);
    if (!reply.ok) return '';
    const time: string | undefined = (await reply.json()).workflow_runs?.[0]?.updated_at;
    if (!time) return '';
    return `Last checked ${new Date(time).toLocaleString('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
  } catch {
    return '';
  }
}
