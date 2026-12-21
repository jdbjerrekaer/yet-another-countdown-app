import { describe, expect, it } from 'vitest';
import { easterSunday, holidayDate, isMilestoneAge, pickHolidaySuggestions, resolveHolidayCountry, shouldSuggestOnOpen, HOLIDAYS } from './holidays';
import type { CountdownEvent } from '../types/countdown';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (s: string) => new Date(`${s}T12:00:00`);
const event = (targetDate: string, isRecurring = false): CountdownEvent => ({
  id: targetDate, title: 'x', emoji: '🎯', targetDate: new Date(`${targetDate}T08:00:00`).toISOString(),
  isRecurring, createdAt: '2026-01-01T00:00:00Z',
});
const keys = (s: { key: string }[]) => s.map((x) => x.key);

describe('holiday dates', () => {
  it('computes Easter Sunday', () => {
    const known = { 2000: '2000-04-23', 2019: '2019-04-21', 2024: '2024-03-31', 2025: '2025-04-20', 2026: '2026-04-05', 2027: '2027-03-28', 2038: '2038-04-25' };
    for (const [year, date] of Object.entries(known)) expect(ymd(easterSunday(Number(year)))).toBe(date);
  });

  it('derives movable feasts', () => {
    expect(ymd(holidayDate({ easter: 39 }, 2027))).toBe('2027-05-06'); // Ascension
    expect(ymd(holidayDate({ nth: [11, 4, 4] }, 2026))).toBe('2026-11-26'); // US Thanksgiving
    expect(ymd(holidayDate({ nth: [5, 1, -1] }, 2027))).toBe('2027-05-31'); // Memorial Day
    expect(ymd(holidayDate({ nth: [9, 1, 1] }, 2027))).toBe('2027-09-06'); // US Labor Day
    expect(ymd(holidayDate({ nth: [10, 1, 2] }, 2027))).toBe('2027-10-11'); // CA Thanksgiving
    expect(ymd(holidayDate({ onOrAfter: [6, 19, 5] }, 2026))).toBe('2026-06-19'); // Midsommarafton
    expect(ymd(holidayDate({ onOrAfter: [6, 19, 5] }, 2027))).toBe('2027-06-25');
  });

  it('uses the local Christmas convention', () => {
    const christmas = (c: string) => HOLIDAYS[c].find((d) => d.key.startsWith('christmas'))!;
    expect(ymd(holidayDate(christmas('DK').rule, 2026))).toBe('2026-12-24');
    expect(ymd(holidayDate(christmas('US').rule, 2026))).toBe('2026-12-25');
  });

  it('maps storefront alpha-3 and falls back to device region', () => {
    expect(resolveHolidayCountry('DNK', 'US')).toBe('DK');
    expect(resolveHolidayCountry(null, 'us')).toBe('US');
    expect(resolveHolidayCountry('JPN', 'SE')).toBe('SE');
    expect(resolveHolidayCountry('JPN', undefined)).toBeNull();
  });
});

describe('pickHolidaySuggestions', () => {
  it('shows the two nearest, never more', () => {
    const s = pickHolidaySuggestions('DK', [], [], at('2026-12-17'));
    expect(s.map((x) => x.id)).toEqual(['DK:christmasEve:2026', 'DK:newYear:2027']);
    // Holidays are one-off countdowns, even fixed-date ones; only birthdays repeat.
    expect(s.every((x) => !x.isRecurring)).toBe(true);
  });

  it('carries the moment each holiday starts', () => {
    const time = (c: string, now: string) => pickHolidaySuggestions(c, [], [], at(now)).map((x) => [x.key, x.hasTime, x.date.getHours(), x.date.getMinutes()]);
    expect(time('DK', '2026-12-17')).toEqual([['christmasEve', true, 18, 0], ['newYear', true, 0, 0]]);
    expect(time('US', '2026-12-17')).toEqual([['christmasDay', true, 7, 0], ['newYear', true, 0, 0]]);
    expect(ymd(pickHolidaySuggestions('US', [], [], at('2026-12-17'))[1].date)).toBe('2027-01-01');
    // All-day holidays keep the editor's 08:00 default and no time.
    expect(time('DK', '2027-01-02')[0]).toEqual(['easter', false, 8, 0]);
  });

  it('skips holidays more than 150 days away', () => {
    // 2027-03-28 Easter is 150 days after 2026-10-29 and 151 after 2026-10-28.
    expect(keys(pickHolidaySuggestions('GB', [], ['GB:christmasDay:2026', 'GB:newYear:2027'], at('2026-10-29')))).toEqual(['easter']);
    expect(pickHolidaySuggestions('GB', [], ['GB:christmasDay:2026', 'GB:newYear:2027'], at('2026-10-28'))).toEqual([]);
  });

  it('skips holidays the user already counts down to', () => {
    expect(keys(pickHolidaySuggestions('DK', [event('2026-12-24')], [], at('2026-12-17')))).toEqual(['newYear', 'easter']);
    // A yearly event from another year still covers the day.
    expect(keys(pickHolidaySuggestions('DK', [event('2020-12-24', true)], [], at('2026-12-17')))).toEqual(['newYear', 'easter']);
  });

  it('a dismissed holiday stays gone that year and the next nearest replaces it', () => {
    const s = pickHolidaySuggestions('DK', [], ['DK:christmasEve:2026'], at('2026-12-17'));
    expect(keys(s)).toEqual(['newYear', 'easter']);
    expect(s[1].isRecurring).toBe(false);
  });

  it('a sooner holiday pushes out the furthest one as time passes', () => {
    // 2027-04-20 (US): Memorial Day, July 4th and Labor Day (139 days) qualify; only the nearest two show.
    expect(keys(pickHolidaySuggestions('US', [], [], at('2027-04-20')))).toEqual(['memorialDay', 'independenceDay']);
    // After Memorial Day, Labor Day slides in behind July 4th; Thanksgiving is still 177 days out.
    expect(keys(pickHolidaySuggestions('US', [], [], at('2027-06-01')))).toEqual(['independenceDay', 'labourDay']);
    // With July 4th covered, only Labor Day is left in the window.
    expect(keys(pickHolidaySuggestions('US', [event('2027-07-04')], [], at('2027-06-01')))).toEqual(['labourDay']);
  });

  it('does not suggest a holiday that is today', () => {
    expect(keys(pickHolidaySuggestions('DK', [], [], at('2026-12-24')))).toEqual(['newYear', 'easter']);
  });

  it('returns nothing for unsupported countries', () => {
    expect(pickHolidaySuggestions(null, [], [], at('2026-12-17'))).toEqual([]);
  });
});

describe('birthday suggestions', () => {
  const bday = (name: string, date: string, age: number) => ({ name, date: at(date), age });

  it('suggests every birthday under 21, every fifth after, every one past 70', () => {
    const yes = [1, 5, 18, 20, 25, 30, 45, 70, 71, 72, 90];
    const no = [0, 21, 22, 24, 26, 31, 44, 69];
    for (const a of yes) expect(isMilestoneAge(a)).toBe(true);
    for (const a of no) expect(isMilestoneAge(a)).toBe(false);
  });

  it('merges milestone birthdays with holidays, nearest two win', () => {
    const birthdays = [bday("Kate's Birthday", '2026-12-20', 30), bday("Bo's Birthday", '2026-12-19', 31)];
    const s = pickHolidaySuggestions('DK', [], [], at('2026-12-17'), birthdays);
    expect(s.map((x) => x.label ?? x.key)).toEqual(["Kate's Birthday", 'christmasEve']);
    expect(s[0]).toMatchObject({ id: "birthday:Kate's Birthday:2026", age: 30, isRecurring: true });
  });

  it('skips birthdays already counted down to, dismissed, or out of the window', () => {
    const kate = [bday("Kate's Birthday", '2026-12-20', 30)];
    expect(pickHolidaySuggestions(null, [event('1996-12-20', true)], [], at('2026-12-17'), kate)).toEqual([]);
    expect(pickHolidaySuggestions(null, [], ["birthday:Kate's Birthday:2026"], at('2026-12-17'), kate)).toEqual([]);
    expect(pickHolidaySuggestions(null, [], [], at('2026-07-01'), kate)).toEqual([]);
  });
});

describe('shouldSuggestOnOpen', () => {
  it('shows on every third counted open, never the first', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => shouldSuggestOnOpen(n))).toEqual([false, false, true, false, false, true, false]);
  });
  it('shows on every open with more than 2 countdowns', () => {
    expect([1, 2, 4].map((n) => shouldSuggestOnOpen(n, 3))).toEqual([true, true, true]);
    expect(shouldSuggestOnOpen(1, 2)).toBe(false);
  });
});
