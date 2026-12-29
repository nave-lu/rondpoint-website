/**
 * Bestand-Abgleich anstoßen: startet den Workflow stock-sync.yml auf GitHub (repository_dispatch).
 * Der Zeitplan von GitHub allein reicht nicht: Er startete oft 5 bis 20 Stunden zu spät, neue Autos
 * standen dann erst am nächsten Tag auf der Website. Die Cron-Trigger von Cloudflare sind pünktlich.
 *
 * Das Token ist dasselbe wie für den Admin-Bereich; repository_dispatch braucht nur „Contents: Read and write“.
 */
import type { Env } from './types';

/** Cron fürs tägliche Aufräumen; alle anderen Trigger in wrangler.jsonc stoßen den Abgleich an */
export const CLEANUP_CRON = '30 3 * * *';

export async function triggerStockSync(env: Env): Promise<boolean> {
  const api = (env.GITHUB_API || 'https://api.github.com').replace(/\/$/, '');
  try {
    const r = await fetch(`${api}/repos/${env.GITHUB_REPO}/dispatches`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'rondpoint-editor',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ event_type: 'stock-sync' }),
    });
    if (r.ok) return true;
    console.error(`Bestand-Abgleich nicht angestoßen: GitHub HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  } catch (e) {
    console.error('Bestand-Abgleich nicht angestoßen: GitHub nicht erreichbar', e);
  }
  return false;
}
