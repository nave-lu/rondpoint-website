/** Regeln des audaris-Laders: Wann sind Autos da, wann wird neu geladen? */
import { describe, expect, it } from 'vitest';
import { GRACE_MS, IDLE_MS, isShowroomUrl, MAX_TRIES, PAUSE_MS, requestFailed, scriptMatters, shouldRetry, showroomReady } from '../src/lib/showroom.ts';

const list = { text: '', hrefs: [] as string[], hash: '#/', height: 1800 };
describe('audaris-Showroom: sind Autos da?', () => {
  it('nur Filter oder graue Platzhalter zählen nicht', () => {
    expect(showroomReady({ ...list, text: 'Fahrzeug-Showroom Alle Hersteller Preis bis 10.000,- €', hrefs: ['#/impressum', '/datenschutz'] })).toBe(false);
    expect(showroomReady({ ...list, hash: '', height: 0 })).toBe(false);
  });
  it('Trefferzahl oder Links zu Fahrzeugen zählen', () => {
    expect(showroomReady({ ...list, text: 'Sortierung Treffer: 280 Verfügbarkeit' })).toBe(true);
    expect(showroomReady({ ...list, hrefs: ['https://www.rondpoint.lu/de/autos/#/geely/geely-starray/517517%231808'] })).toBe(true);
  });
  it('Direktlink auf ein Fahrzeug: sichtbarer Inhalt genügt', () => {
    const car = { text: 'x'.repeat(1700), hrefs: [], hash: '#/geely/starray/517517%231808', height: 1073 };
    expect(showroomReady(car)).toBe(true);
    expect(showroomReady({ ...car, text: '', height: 0 })).toBe(false);
  });
});
describe('audaris-Showroom: Ausfall erkennen und neu laden', () => {
  const api = 'https://api.x.aks-prod.audaris.net/v1/clients/2765/website-vehicles?x';
  it('nur gescheiterte Abfragen an audaris', () => {
    expect(isShowroomUrl('https://audaris.net.example.com/')).toBe(false);
    expect(requestFailed({ name: api, initiatorType: 'xmlhttprequest', responseStatus: 503 })).toBe(true);
    expect(requestFailed({ name: api, initiatorType: 'fetch', responseStatus: 0 })).toBe(true);
    expect(requestFailed({ name: api, initiatorType: 'xmlhttprequest', responseStatus: 200 })).toBe(false);
    expect(requestFailed({ name: api, initiatorType: 'xmlhttprequest' })).toBe(false); // Browser kennt den Status nicht
    // Skripte und Bilder fremder Server melden immer 0
    expect(requestFailed({ name: 'https://widget.x.cloud.audaris.icu/app.js', initiatorType: 'script', responseStatus: 0 })).toBe(false);
    expect(requestFailed({ name: 'https://www.rondpoint.lu/api/x', initiatorType: 'fetch', responseStatus: 500 })).toBe(false);
  });
  it('fehlende Programmteile zählen, die Platzhalter-Datei nicht', () => {
    expect(scriptMatters('https://widget.x.cloud.audaris.icu/app.1.js')).toBe(true);
    expect(scriptMatters('https://widget.x.cloud.audaris.icu/boot-skeleton.js')).toBe(false);
  });
  it('langsame Verbindungen laden weiter, solange etwas ankommt', () => {
    expect(shouldRetry(60_000, null, 60_000 - IDLE_MS + 1)).toBe(false);
    expect(shouldRetry(60_000, null, 60_000 - IDLE_MS)).toBe(true);
    expect(shouldRetry(60_000, 60_000 - GRACE_MS + 1, 60_000)).toBe(false);
    expect(shouldRetry(60_000, 60_000 - GRACE_MS, 60_000)).toBe(true);
    expect(PAUSE_MS).toHaveLength(MAX_TRIES - 1);
  });
});
