/**
 * Regeln für den Lader des audaris-Showrooms (components/cars/PartnerShowroom.astro), ohne DOM testbar.
 *
 * Warum: audaris hängt seinen Rahmen (Shadow DOM) sofort an und holt Programm, Einstellungen und Autos
 * erst danach. Fällt davon etwas aus, bleibt der Rahmen leer. „Rahmen da“ heißt also nicht „Autos da“.
 */

/** Versuche insgesamt: der erste und zwei Wiederholungen */
export const MAX_TRIES = 3;
/** So lange darf nach einem erkannten Ausfall noch etwas kommen, bevor neu geladen wird */
export const GRACE_MS = 2500;
/** So lange darf ohne jede Antwort von audaris nichts passieren (langsame Verbindungen laden weiter) */
export const IDLE_MS = 12_000;
/** Pause vor der 1. und 2. Wiederholung */
export const PAUSE_MS = [1000, 4000];

/** Eigene Unterseiten von audaris: Fahrzeug-Details, Impressum … („#/“ allein ist die Liste) */
const isSubpage = (hash: string) => /^#\/./.test(hash);

/** Zeigt der Showroom wirklich etwas? Liste: Trefferzahl oder Links zu Autos; Unterseite: sichtbarer Inhalt */
export function showroomReady(s: { text: string; hrefs: string[]; hash: string; height: number }): boolean {
  if (isSubpage(s.hash)) return s.height > 200 && s.text.length > 600;
  return /Treffer:\s*\d/.test(s.text) || s.hrefs.some((h) => /#\/[^/]+\/[^/]+\/[^/]+/.test(h));
}

export function isShowroomUrl(url: string): boolean {
  try {
    return /(^|\.)audaris\.(icu|net)$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Abfrage an audaris gescheitert? (Browser ohne responseStatus: unbekannt, dann zählt nur IDLE_MS) */
export function requestFailed(e: { name: string; initiatorType: string; responseStatus?: number }): boolean {
  if (!isShowroomUrl(e.name) || e.responseStatus === undefined) return false;
  return /^(fetch|xmlhttprequest)$/.test(e.initiatorType) && (e.responseStatus === 0 || e.responseStatus >= 400);
}

/** Ein Programmteil fehlt. boot-skeleton.js zeichnet nur graue Platzhalter und zählt nicht. */
export const scriptMatters = (src: string) => isShowroomUrl(src) && !src.includes('boot-skeleton');

/** Neu laden? brokenAt = Zeitpunkt des ersten erkannten Ausfalls, lastActivity = letzte Antwort von audaris */
export function shouldRetry(now: number, brokenAt: number | null, lastActivity: number): boolean {
  return (brokenAt !== null && now - brokenAt >= GRACE_MS) || now - lastActivity >= IDLE_MS;
}
