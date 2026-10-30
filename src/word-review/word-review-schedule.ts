import { BOT_TIME_ZONE, formatBotDateTime } from '../common/bot-time';

export const WORD_REVIEW_TIME_ZONE = 'Asia/Tbilisi';
export const WORD_REVIEW_INTERVAL_DAYS = 3;
export const WORD_REVIEW_SCHEDULE_LABEL = 'каждые 3 дня в 08:00 МСК';
export const MAX_REVIEW_DISCUSSION_DAYS = 30;

/** Tbilisi calendar date, independent of the server's local time zone. */
export function reviewCalendarDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: WORD_REVIEW_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function nextReviewDate(anchor: Date, now: Date): Date {
  // Asia/Tbilisi uses UTC+04:00. The initial delivery may happen at any hour;
  // every subsequent delivery is at 09:00 on the anchored three-day cycle.
  const next = new Date(`${reviewCalendarDate(anchor)}T09:00:00+04:00`);
  do {
    next.setUTCDate(next.getUTCDate() + WORD_REVIEW_INTERVAL_DAYS);
  } while (next <= now);
  return next;
}

/**
 * Reads «01.11» or «01.11.2026» as 21:00 Moscow time on that date. Without a
 * year it takes the nearest such date ahead, so «02.01» works in late December.
 */
export function parseReviewDeadline(text: string, now: Date): Date | null {
  const match = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\.?$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const currentYear = Number(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: BOT_TIME_ZONE,
      year: 'numeric',
    }).format(now),
  );
  const years = match[3] ? [Number(match[3])] : [currentYear, currentYear + 1];
  const latest = new Date(now);
  latest.setUTCDate(latest.getUTCDate() + MAX_REVIEW_DISCUSSION_DAYS);
  for (const year of years) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
      return null;
    // Moscow has stayed at UTC+03:00 since 2014.
    const deadline = new Date(
      `${date.toISOString().slice(0, 10)}T21:00:00+03:00`,
    );
    if (deadline > now) return deadline <= latest ? deadline : null;
  }
  return null;
}

export function formatReviewDate(date: Date): string {
  return formatBotDateTime(date);
}
