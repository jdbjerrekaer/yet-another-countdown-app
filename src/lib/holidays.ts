import type { CountdownEvent } from '../types/countdown';

// Public holidays (helligdage, not mærkedage) per App Store country, in each
// country's own convention: Nordics and Germany celebrate Christmas on the 24th,
// everyone else on the 25th. Titles come from i18n `holidays.<key>`.

type Rule =
  | { fixed: [month: number, day: number] } // month 1-12
  | { easter: number } // days after Easter Sunday
  | { nth: [month: number, weekday: number, n: number] } // weekday 0=Sun; n=-1 is last
  | { onOrAfter: [month: number, day: number, weekday: number] };

interface HolidayDef {
  key: string;
  emoji: string;
  rule: Rule;
  /** The moment it starts, local [hour, minute]; omitted = all-day. */
  time?: [number, number];
}

const h = (key: string, emoji: string, rule: Rule, time?: [number, number]): HolidayDef => ({ key, emoji, rule, time });

// Midnight: the countdown everyone actually watches.
const NEW_YEAR = h('newYear', '🎆', { fixed: [1, 1] }, [0, 0]);
const EASTER = h('easter', '🐣', { easter: 0 });
const ASCENSION = h('ascension', '☁️', { easter: 39 });
const LABOUR_DAY = h('labourDay', '🛠️', { fixed: [5, 1] });
// When Christmas Eve "starts" differs per country: Finland's Christmas peace is
// declared at noon, Sweden gathers for Kalle Anka at 15:00, Norway rings it in
// with church bells at 17:00, Denmark and Germany sit down in the evening.
const christmasEve = (hour: number) => h('christmasEve', '🎄', { fixed: [12, 24] }, [hour, 0]);
// Christmas morning: presents under the tree.
const CHRISTMAS_DAY = h('christmasDay', '🎁', { fixed: [12, 25] }, [7, 0]);
const EPIPHANY = h('epiphany', '👑', { fixed: [1, 6] });
// Midsommarafton / juhannusaatto: the Friday between 19 and 25 June.
const MIDSUMMER_EVE = h('midsummerEve', '🌸', { onOrAfter: [6, 19, 5] });

export const HOLIDAYS: Record<string, HolidayDef[]> = {
  DK: [NEW_YEAR, EASTER, ASCENSION, christmasEve(18)],
  SE: [NEW_YEAR, EASTER, LABOUR_DAY, ASCENSION, h('nationalDay', '🇸🇪', { fixed: [6, 6] }), MIDSUMMER_EVE, christmasEve(15)],
  NO: [NEW_YEAR, EASTER, LABOUR_DAY, ASCENSION, h('constitutionDay', '🇳🇴', { fixed: [5, 17] }), christmasEve(17)],
  FI: [NEW_YEAR, EASTER, LABOUR_DAY, ASCENSION, MIDSUMMER_EVE, h('independenceDay', '🇫🇮', { fixed: [12, 6] }), christmasEve(12)],
  DE: [NEW_YEAR, EASTER, LABOUR_DAY, ASCENSION, h('germanUnityDay', '🇩🇪', { fixed: [10, 3] }), christmasEve(18)],
  FR: [NEW_YEAR, EASTER, LABOUR_DAY, ASCENSION, h('bastilleDay', '🇫🇷', { fixed: [7, 14] }), CHRISTMAS_DAY],
  ES: [NEW_YEAR, EPIPHANY, EASTER, LABOUR_DAY, h('nationalDay', '🇪🇸', { fixed: [10, 12] }), CHRISTMAS_DAY],
  IT: [NEW_YEAR, EPIPHANY, EASTER, LABOUR_DAY, h('republicDay', '🇮🇹', { fixed: [6, 2] }), h('ferragosto', '☀️', { fixed: [8, 15] }), CHRISTMAS_DAY],
  PT: [NEW_YEAR, EASTER, h('freedomDay', '🌹', { fixed: [4, 25] }), LABOUR_DAY, h('portugalDay', '🇵🇹', { fixed: [6, 10] }), CHRISTMAS_DAY],
  GB: [NEW_YEAR, EASTER, CHRISTMAS_DAY],
  US: [
    NEW_YEAR,
    h('memorialDay', '🇺🇸', { nth: [5, 1, -1] }),
    h('independenceDay', '🎆', { fixed: [7, 4] }),
    h('labourDay', '🛠️', { nth: [9, 1, 1] }),
    h('thanksgiving', '🦃', { nth: [11, 4, 4] }),
    CHRISTMAS_DAY,
  ],
  CA: [NEW_YEAR, EASTER, h('canadaDay', '🇨🇦', { fixed: [7, 1] }), h('thanksgiving', '🦃', { nth: [10, 1, 2] }), CHRISTMAS_DAY],
  MX: [NEW_YEAR, LABOUR_DAY, h('independenceDay', '🇲🇽', { fixed: [9, 16] }), CHRISTMAS_DAY],
};

// StoreKit's Storefront.countryCode is ISO 3166-1 alpha-3.
const ALPHA3: Record<string, string> = {
  DNK: 'DK', SWE: 'SE', NOR: 'NO', FIN: 'FI', DEU: 'DE', FRA: 'FR', ESP: 'ES',
  ITA: 'IT', PRT: 'PT', GBR: 'GB', USA: 'US', CAN: 'CA', MEX: 'MX',
};

/** First of the given codes (alpha-2 or alpha-3) that we have holidays for. */
export function resolveHolidayCountry(...codes: (string | null | undefined)[]): string | null {
  for (const raw of codes) {
    const code = raw?.toUpperCase();
    const alpha2 = code && (ALPHA3[code] ?? code);
    if (alpha2 && HOLIDAYS[alpha2]) return alpha2;
  }
  return null;
}

/** Easter Sunday (Gregorian, anonymous algorithm), local midnight. */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const hh = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - hh - k) % 7;
  const m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const month = Math.floor((hh + l - 7 * m + 114) / 31);
  const day = ((hh + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function holidayDate(rule: Rule, year: number): Date {
  if ('fixed' in rule) return new Date(year, rule.fixed[0] - 1, rule.fixed[1]);
  if ('easter' in rule) {
    const d = easterSunday(year);
    d.setDate(d.getDate() + rule.easter);
    return d;
  }
  if ('onOrAfter' in rule) {
    const [month, day, weekday] = rule.onOrAfter;
    const d = new Date(year, month - 1, day);
    d.setDate(day + ((weekday - d.getDay() + 7) % 7));
    return d;
  }
  const [month, weekday, n] = rule.nth;
  if (n > 0) {
    const first = new Date(year, month - 1, 1);
    return new Date(year, month - 1, 1 + ((weekday - first.getDay() + 7) % 7) + (n - 1) * 7);
  }
  const last = new Date(year, month, 0);
  return new Date(year, month - 1, last.getDate() - ((last.getDay() - weekday + 7) % 7));
}

export interface HolidaySuggestion {
  /** `${country}:${key}:${year}` or `birthday:${name}:${year}`; dismissals are stored by this, so a dismissed one stays gone for that year only. */
  id: string;
  /** i18n key under holidays.names; empty for birthdays, which carry `label`. */
  key: string;
  /** Birthdays: the calendar's title without the age, e.g. "Kate Bell's Birthday". */
  label?: string;
  /** Birthdays: the age they turn. */
  age?: number;
  emoji: string;
  date: Date; // the holiday's start time, or local 08:00 (the editor's all-day default)
  hasTime: boolean;
  /** Fixed-date holidays repeat yearly; movable ones (Easter etc.) do not. */
  isRecurring: boolean;
}

export const SUGGESTION_WINDOW_DAYS = 150;
export const MAX_SUGGESTIONS = 2;

/** A birthday from the user's calendar, as the Birthdays calendar reports it. */
export interface CalendarBirthday {
  name: string; // title with the age removed
  date: Date; // the upcoming occurrence
  age: number; // the age turned on that date
}

/** Every birthday under 21, then every fifth (25, 30, ...), then every one past 70. */
export const isMilestoneAge = (age: number) => age >= 1 && (age < 21 || age % 5 === 0 || age > 70);

const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

/** True when the user already counts down to this calendar day. */
function isCovered(events: CountdownEvent[], date: Date): boolean {
  return events.some((e) => {
    const t = new Date(e.targetDate);
    return t.getMonth() === date.getMonth() && t.getDate() === date.getDate() &&
      (e.isRecurring || t.getFullYear() === date.getFullYear());
  });
}

/**
 * The nearest upcoming holidays and milestone birthdays (at most
 * MAX_SUGGESTIONS together, at most SUGGESTION_WINDOW_DAYS away) that the user
 * has neither a countdown for nor dismissed. Re-run on every open: when a sooner holiday qualifies it pushes out
 * the furthest one, so the shown ones are always the nearest.
 */
export function pickHolidaySuggestions(
  country: string | null,
  events: CountdownEvent[],
  dismissed: readonly string[],
  now: Date = new Date(),
  birthdays: readonly CalendarBirthday[] = [],
): HolidaySuggestion[] {
  const today = dayNumber(now);
  const out: HolidaySuggestion[] = [];
  for (const b of birthdays) {
    const date = new Date(b.date.getFullYear(), b.date.getMonth(), b.date.getDate(), 8);
    const days = dayNumber(date) - today;
    const id = `birthday:${b.name}:${date.getFullYear()}`;
    if (!isMilestoneAge(b.age) || days < 1 || days > SUGGESTION_WINDOW_DAYS) continue;
    if (dismissed.includes(id) || isCovered(events, date)) continue;
    out.push({ id, key: '', label: b.name, age: b.age, emoji: '🎂', date, hasTime: false, isRecurring: true });
  }
  for (const def of (country && HOLIDAYS[country]) || []) {
    for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
      const date = holidayDate(def.rule, year);
      const days = dayNumber(date) - today;
      // Today itself is not worth a countdown.
      if (days < 1 || days > SUGGESTION_WINDOW_DAYS) continue;
      const id = `${country}:${def.key}:${year}`;
      if (dismissed.includes(id) || isCovered(events, date)) continue;
      date.setHours(def.time?.[0] ?? 8, def.time?.[1] ?? 0, 0, 0);
      out.push({ id, key: def.key, emoji: def.emoji, date, hasTime: !!def.time, isRecurring: false }); // one-off: people add it again next year if they want it
      break;
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX_SUGGESTIONS);
}

/**
 * Show suggestions on every SUGGEST_EVERY_N_OPENS-th counted open (the onboarding launch never counts),
 * and on every open once the user has more than ALWAYS_SUGGEST_ABOVE countdowns.
 */
export const SUGGEST_EVERY_N_OPENS = 3;
export const ALWAYS_SUGGEST_ABOVE = 2;
export const shouldSuggestOnOpen = (openCount: number, countdowns = 0) =>
  openCount > 0 && (countdowns > ALWAYS_SUGGEST_ABOVE || openCount % SUGGEST_EVERY_N_OPENS === 0);
