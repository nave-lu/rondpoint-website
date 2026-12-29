/**
 * GET /api/google-rating → { value, count }: aktuelle Bewertung des Google-Profils (Places API).
 *
 * - Google verbietet, die Bewertung zu speichern (Maps-Nutzungsbedingungen 3.2.3, EWR-Bedingungen 15.4).
 *   Deshalb wird sie bei jedem Aufruf frisch abgefragt und nirgends abgelegt.
 * - Die Abfrage macht der Server: Daten über Besucher (auch die IP-Adresse) gehen nicht an Google.
 * - Kostenbremse: höchstens MAX_PER_DAY Abfragen am Tag. Google schenkt 1000 im Monat
 *   („Place Details Enterprise“, Stand 12/2026), 31 × 30 = 930 bleiben darunter.
 * - Ohne Schlüssel, über der Grenze oder bei einem Fehler: 204. Die Seite zeigt dann den Stand aus
 *   site.json → googleRating.
 */
import type { Env } from './types';

export const MAX_PER_DAY = 30;

/** Zählt eine Abfrage und meldet, ob sie noch im Rahmen liegt (in einem Schritt, auch bei gleichzeitigen Aufrufen) */
async function withinLimit(env: Env, now: Date): Promise<boolean> {
  const row = await env.DB.prepare('INSERT INTO daily_usage (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n')
    .bind(now.toISOString().slice(0, 10), MAX_PER_DAY)
    .first<{ n: number }>();
  return row !== null;
}

export async function googleRating(req: Request, env: Env, now = new Date()): Promise<Response> {
  const none = new Response(null, { status: 204 });
  if (!env.GOOGLE_PLACES_KEY || !env.GOOGLE_PLACE_ID) return none;
  // nur unsere eigenen Seiten (fremde Seiten und einfache Programme sollen das Kontingent nicht aufbrauchen)
  if (req.headers.get('sec-fetch-site') !== 'same-origin') return none;
  if (!(await withinLimit(env, now))) return none;
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${env.GOOGLE_PLACE_ID}`, {
      headers: { 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': 'rating,userRatingCount' },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) {
      console.error(`Google-Bewertung: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      return none;
    }
    const d = (await r.json()) as { rating?: unknown; userRatingCount?: unknown };
    const value = Number(d.rating);
    const count = Number(d.userRatingCount);
    if (!(value >= 1 && value <= 5) || !Number.isInteger(count) || count < 1) return none;
    return Response.json({ value, count });
  } catch (e) {
    console.error('Google-Bewertung nicht abrufbar', e);
    return none;
  }
}
