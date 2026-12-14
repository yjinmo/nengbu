import type { ISODate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** 로컬 시간 기준 오늘 날짜 */
export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toUTC(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function addDays(iso: ISODate, n: number): ISODate {
  const t = new Date(toUTC(iso) + n * 86400000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** b - a (일) */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000);
}

export function monthOf(iso: ISODate): number {
  return Number(iso.slice(5, 7));
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
export function weekdayKo(iso: ISODate): string {
  return WEEKDAYS[new Date(toUTC(iso)).getUTCDay()]!;
}
