import { RecallRating, StudyItem } from '../types/study';

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addDaysISO(isoDate: string, days: number): string {
  const date = parseISODate(isoDate);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO);
  const to = parseISODate(toISO);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function formatShortDate(isoDate: string): string {
  const date = parseISODate(isoDate);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatWeekdayShort(isoDate: string): string {
  const date = parseISODate(isoDate);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
  });
}

export function formatInterval(days: number): string {
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  const months = Math.round((days / 30) * 10) / 10;
  if (months < 12) return `${months} mo`;
  const years = Math.round((days / 365) * 10) / 10;
  return `${years} yr`;
}

export function formatIntervalCompact(days: number): string {
  if (days <= 0) return '0d';
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo`;
  const years = Math.round((days / 365) * 10) / 10;
  return `${years}y`;
}

export interface SM2Result {
  easeFactor: number;
  interval: number;
  repetitions: number;
  lapses: number;
  dueDate: string;
}

/**
 * SM-2 Spaced Repetition Scheduler with Hard / Good / Easy calibration.
 * - Rating 1 (Again): resets repetitions to 0, schedules 1 day out, lowers ease factor.
 * - Rating 2 (Hard): small interval step (1.2x current or 1 day if new), slight ease penalty.
 * - Rating 3 (Good): canonical SM-2 progression (1d -> 6d -> interval * ease).
 * - Rating 4 (Easy): accelerated progression (4d if new, else 1.3x Good interval), increases ease.
 */
export function calculateNextReview(
  item: Pick<StudyItem, 'easeFactor' | 'interval' | 'repetitions' | 'lapses'>,
  rating: RecallRating,
  todayISO: string = getTodayISO(),
  maxIntervalDays: number = 365
): SM2Result {
  let easeFactor = item.easeFactor;
  let interval = item.interval;
  let repetitions = item.repetitions;
  let lapses = item.lapses;

  if (rating === 1) {
    // Again — forgot / lapse
    repetitions = 0;
    interval = 1;
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === 2) {
    // Hard
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 3;
    } else {
      interval = Math.max(interval + 1, Math.round(interval * 1.2));
    }
    repetitions += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.14).toFixed(2)));
  } else if (rating === 3) {
    // Good (standard SM-2)
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
    // Ease stays balanced (+0.00 on Good to keep long-term stability predictable)
  } else {
    // Easy (rating === 4)
    if (repetitions === 0) {
      interval = 4;
    } else if (repetitions === 1) {
      interval = 8;
    } else {
      interval = Math.round(interval * easeFactor * 1.3);
    }
    repetitions += 1;
    easeFactor = Math.min(3.2, Number((easeFactor + 0.15).toFixed(2)));
  }

  interval = Math.min(maxIntervalDays, Math.max(1, interval));
  const dueDate = addDaysISO(todayISO, interval);

  return {
    easeFactor,
    interval,
    repetitions,
    lapses,
    dueDate,
  };
}

export function previewAllRatings(
  item: Pick<StudyItem, 'easeFactor' | 'interval' | 'repetitions' | 'lapses'>,
  todayISO: string = getTodayISO(),
  maxIntervalDays: number = 365
): Record<RecallRating, SM2Result> {
  return {
    1: calculateNextReview(item, 1, todayISO, maxIntervalDays),
    2: calculateNextReview(item, 2, todayISO, maxIntervalDays),
    3: calculateNextReview(item, 3, todayISO, maxIntervalDays),
    4: calculateNextReview(item, 4, todayISO, maxIntervalDays),
  };
}

export type ItemStatus = 'overdue' | 'due' | 'new' | 'scheduled' | 'mastered';

export function getItemStatus(item: StudyItem, todayISO: string = getTodayISO()): ItemStatus {
  if (item.repetitions === 0 && item.lastReviewedDate === null) {
    return 'new';
  }
  const diff = diffDaysISO(todayISO, item.dueDate);
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'due';
  if (item.interval >= 21 && item.repetitions >= 3) return 'mastered';
  return 'scheduled';
}

export function getItemStatusLabel(status: ItemStatus, item: StudyItem, todayISO: string): string {
  if (status === 'new') return 'New topic';
  if (status === 'overdue') {
    const daysLate = Math.abs(diffDaysISO(todayISO, item.dueDate));
    return daysLate === 1 ? 'Overdue 1d' : `Overdue ${daysLate}d`;
  }
  if (status === 'due') return 'Due today';
  const daysUntil = diffDaysISO(todayISO, item.dueDate);
  if (status === 'mastered') return `Mastered · in ${formatIntervalCompact(daysUntil)}`;
  return `In ${formatIntervalCompact(daysUntil)}`;
}

/**
 * Estimates retention probability R(t) = e^(-t / S) using interval as stability proxy.
 */
export function estimateRetention(daysSinceReview: number, stabilityDays: number): number {
  const s = Math.max(1, stabilityDays);
  const r = Math.exp(-Math.max(0, daysSinceReview) / (s * 1.44));
  return Math.max(0.05, Math.min(1, r));
}

/**
 * Updates a card's SM-2 performance state and returns the updated items list
 * along with the recomputed due review queue ordered by priority (overdue -> due -> new).
 */
export function updateReviewQueue(
  items: StudyItem[],
  itemId: string,
  rating: RecallRating,
  todayISO: string = getTodayISO(),
  maxIntervalDays: number = 365
): {
  updatedItems: StudyItem[];
  dueQueue: StudyItem[];
  nextResult: SM2Result | null;
} {
  let nextResult: SM2Result | null = null;

  const updatedItems = items.map((item) => {
    if (item.id !== itemId) return item;
    const result = calculateNextReview(item, rating, todayISO, maxIntervalDays);
    nextResult = result;
    return {
      ...item,
      easeFactor: result.easeFactor,
      interval: result.interval,
      repetitions: result.repetitions,
      lapses: result.lapses,
      dueDate: result.dueDate,
      lastReviewedDate: todayISO,
      history: [
        ...item.history,
        {
          date: todayISO,
          rating,
          intervalAfter: result.interval,
          easeAfter: result.easeFactor,
        },
      ],
    };
  });

  const dueQueue = buildDueReviewQueue(updatedItems, todayISO);
  return { updatedItems, dueQueue, nextResult };
}

export function buildDueReviewQueue(
  items: StudyItem[],
  todayISO: string = getTodayISO()
): StudyItem[] {
  const priority: Record<ItemStatus, number> = {
    overdue: 0,
    due: 1,
    new: 2,
    scheduled: 3,
    mastered: 4,
  };

  return items
    .filter((item) => {
      const status = getItemStatus(item, todayISO);
      return status === 'overdue' || status === 'due' || status === 'new';
    })
    .sort((a, b) => {
      const pa = priority[getItemStatus(a, todayISO)];
      const pb = priority[getItemStatus(b, todayISO)];
      if (pa !== pb) return pa - pb;
      return a.dueDate.localeCompare(b.dueDate);
    });
}

/**
 * Computes the user's consecutive active study streak and 7-day visual tracker data.
 */
export function computeLearningStreak(
  activeDatesSet: Set<string>,
  todayISO: string = getTodayISO()
): {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  last7Days: { date: string; weekday: string; studied: boolean; isToday: boolean }[];
} {
  const studiedToday = activeDatesSet.has(todayISO);
  let currentStreak = 0;
  let offset = studiedToday ? 0 : -1;
  while (activeDatesSet.has(addDaysISO(todayISO, offset))) {
    currentStreak += 1;
    offset -= 1;
  }

  // Compute longest historical streak from sorted dates
  const sortedDates = Array.from(activeDatesSet).sort();
  let longestStreak = currentStreak;
  let running = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    if (i === 0 || diffDaysISO(sortedDates[i - 1], sortedDates[i]) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  const last7Days = [];
  for (let d = -6; d <= 0; d++) {
    const iso = addDaysISO(todayISO, d);
    last7Days.push({
      date: iso,
      weekday: formatWeekdayShort(iso),
      studied: activeDatesSet.has(iso),
      isToday: d === 0,
    });
  }

  return {
    currentStreak,
    longestStreak,
    studiedToday,
    last7Days,
  };
}
