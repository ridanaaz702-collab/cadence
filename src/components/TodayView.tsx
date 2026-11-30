import { useMemo, useState } from 'react';
import { Check, Flame, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import { ReviewLog, StudyItem, StudySettings, Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';
import {
  computeLearningStreak,
  diffDaysISO,
  formatIntervalCompact,
  formatShortDate,
  getItemStatus,
  getItemStatusLabel,
  getTodayISO,
} from '../utils/sm2';

interface TodayViewProps {
  subjects: Subject[];
  items: StudyItem[];
  reviewLogs: ReviewLog[];
  settings: StudySettings;
  onUpdateSettings: (updates: Partial<StudySettings>) => void;
  onStartSession: (itemIds?: string[]) => void;
  onAddTopic: () => void;
  onEditTopic: (item: StudyItem) => void;
  onDeleteTopic: (id: string) => void;
  onAddSubject: () => void;
}

type QueueFilter = 'queue' | 'overdue' | 'due' | 'new' | 'completed';

export function TodayView({
  subjects,
  items,
  reviewLogs,
  settings,
  onUpdateSettings,
  onStartSession,
  onAddTopic,
  onEditTopic,
  onDeleteTopic,
  onAddSubject,
}: TodayViewProps) {
  const today = getTodayISO();
  const [filter, setFilter] = useState<QueueFilter>('queue');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const stats = useMemo(() => {
    let overdueCount = 0;
    let dueCount = 0;
    let newCount = 0;
    let queueMinutes = 0;

    items.forEach((item) => {
      const status = getItemStatus(item, today);
      if (status === 'overdue') {
        overdueCount += 1;
        queueMinutes += item.estimatedMinutes;
      } else if (status === 'due') {
        dueCount += 1;
        queueMinutes += item.estimatedMinutes;
      } else if (status === 'new') {
        newCount += 1;
        queueMinutes += item.estimatedMinutes;
      }
    });

    const todayLogs = reviewLogs.filter((l) => l.date === today);
    const minutesToday = todayLogs.reduce((sum, l) => sum + l.minutesSpent, 0);
    const reviewedTodayIds = new Set(todayLogs.map((l) => l.itemId));

    return {
      overdueCount,
      dueCount,
      newCount,
      totalDueToday: overdueCount + dueCount,
      totalQueue: overdueCount + dueCount + newCount,
      queueMinutes,
      minutesToday,
      reviewsLoggedToday: todayLogs.length,
      reviewedTodayCount: reviewedTodayIds.size,
      reviewedTodayIds,
    };
  }, [items, reviewLogs, today]);

  const streak = useMemo(() => {
    const activeDates = new Set(reviewLogs.map((l) => l.date));
    return computeLearningStreak(activeDates, today);
  }, [reviewLogs, today]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return items
      .filter((item) => {
        if (subjectFilter !== 'all' && item.subjectId !== subjectFilter) {
          return false;
        }
        if (query) {
          const subj = subjectById.get(item.subjectId);
          const hay = `${item.title} ${item.prompt} ${subj?.name || ''} ${subj?.code || ''}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }

        const status = getItemStatus(item, today);
        if (filter === 'queue') {
          return status === 'overdue' || status === 'due' || status === 'new';
        }
        if (filter === 'overdue') return status === 'overdue';
        if (filter === 'due') return status === 'due';
        if (filter === 'new') return status === 'new';
        if (filter === 'completed') {
          return stats.reviewedTodayIds.has(item.id);
        }
        return true;
      })
      .sort((a, b) => {
        const statusOrder: Record<string, number> = {
          overdue: 0,
          due: 1,
          new: 2,
          scheduled: 3,
          mastered: 4,
        };
        const sa = statusOrder[getItemStatus(a, today)];
        const sb = statusOrder[getItemStatus(b, today)];
        if (sa !== sb) return sa - sb;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [items, subjectFilter, searchQuery, filter, today, subjectById, stats.reviewedTodayIds]);

  const upcomingExams = useMemo(() => {
    return subjects
      .filter((s) => s.examDate !== null)
      .map((s) => {
        const daysLeft = diffDaysISO(today, s.examDate!);
        const subjItems = items.filter((i) => i.subjectId === s.id);
        const solidItems = subjItems.filter((i) => i.interval >= 6).length;
        const dueNow = subjItems.filter((i) => {
          const st = getItemStatus(i, today);
          return st === 'overdue' || st === 'due' || st === 'new';
        }).length;
        return {
          subject: s,
          daysLeft,
          totalItems: subjItems.length,
          solidItems,
          dueNow,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [subjects, items, today]);

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  }, []);

  const minuteGoalPct = Math.min(
    100,
    Math.round((stats.minutesToday / Math.max(1, settings.dailyMinuteGoal)) * 100)
  );
  const cardGoalPct = Math.min(
    100,
    Math.round((stats.reviewsLoggedToday / Math.max(1, settings.dailyCardGoal)) * 100)
  );

  // Next streak milestone (7, 14, 30, 60, 100)
  const nextMilestone = [7, 14, 30, 60, 100].find((m) => m > streak.currentStreak) || 100;
  const milestonePct = Math.min(
    100,
    Math.round((streak.currentStreak / nextMilestone) * 100)
  );

  return (
    <div className="space-y-8">
      {/* Editorial Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{formattedToday}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Daily Study Plan
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onAddSubject}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Subject
          </button>
          <button
            type="button"
            onClick={onAddTopic}
            disabled={subjects.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900 bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Topic
          </button>
        </div>
      </div>

      {/* 4-Column Flat Metric Strip: Cards Due Today, Daily Card Goal, Daily Time Goal, Learning Streak */}
      <section
        aria-label="Daily study summary"
        className="grid grid-cols-1 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 sm:grid-cols-2 lg:grid-cols-4 lg:divide-y-0 lg:divide-x"
      >
        {/* KPI 1: Cards Due for Review Today */}
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">
            Due for Review Today
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.totalQueue} cards
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {stats.overdueCount > 0 ? (
              <span className="font-medium text-red-600">
                {stats.overdueCount} overdue
              </span>
            ) : (
              '0 overdue'
            )}
            {' · '}
            {stats.dueCount} due · {stats.newCount} new
          </p>
        </div>

        {/* KPI 2: Daily Card Review Goal */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">
              Daily Card Goal
            </p>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {cardGoalPct}%
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.reviewsLoggedToday}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {settings.dailyCardGoal} cards
            </span>
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                cardGoalPct >= 100 ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{ width: `${cardGoalPct}%` }}
            />
          </div>
        </div>

        {/* KPI 3: Daily Study Time Goal */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">
              Daily Time Goal
            </p>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {minuteGoalPct}%
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.minutesToday}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {settings.dailyMinuteGoal} min
            </span>
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                minuteGoalPct >= 100 ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{ width: `${minuteGoalPct}%` }}
            />
          </div>
        </div>

        {/* KPI 4: Current Learning Streak */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">
              Learning Streak
            </p>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              Best {streak.longestStreak}d
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {streak.currentStreak} days
          </p>
          <p className="mt-1.5 text-xs tabular-nums">
            {streak.studiedToday ? (
              <span className="font-medium text-emerald-700">
                Today&apos;s check-in complete
              </span>
            ) : (
              <span className="text-amber-700 font-medium">
                Complete 1 review to extend streak
              </span>
            )}
          </p>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Active Queue */}
        <section className="space-y-4 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Segmented Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter study queue"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto"
            >
              {(
                [
                  { id: 'queue', label: `All Queue (${stats.totalQueue})` },
                  { id: 'overdue', label: `Overdue (${stats.overdueCount})` },
                  { id: 'due', label: `Due (${stats.dueCount})` },
                  { id: 'new', label: `New (${stats.newCount})` },
                  {
                    id: 'completed',
                    label: `Done (${stats.reviewedTodayCount})`,
                  },
                ] as { id: QueueFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {filteredItems.length > 0 && filter !== 'completed' && (
              <button
                type="button"
                onClick={() => onStartSession(filteredItems.map((i) => i.id))}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Review Filtered ({filteredItems.length} · {stats.queueMinutes}m)
              </button>
            )}
          </div>

          {/* Search and Subject Filter */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics or recall prompts..."
                aria-label="Search topics"
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none sm:w-56"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code ? `${s.code} · ${s.name}` : s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Queue List */}
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {items.length === 0
                  ? 'Your study queue is empty'
                  : filter === 'queue'
                    ? 'All queued reviews complete for today'
                    : 'No topics match this filter'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                {items.length === 0
                  ? 'Create a subject and add active-recall topics to build your spaced repetition schedule.'
                  : filter === 'queue'
                    ? 'You have completed all scheduled and new items for today. Check Schedule to preview tomorrow or pull topics forward.'
                    : 'Try switching queue tabs or clearing your search query.'}
              </p>
              <div className="mt-5 flex justify-center gap-3">
                {items.length === 0 ? (
                  <button
                    type="button"
                    onClick={subjects.length === 0 ? onAddSubject : onAddTopic}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    {subjects.length === 0 ? 'Create First Subject' : 'Add First Topic'}
                  </button>
                ) : (
                  filter !== 'queue' && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('queue');
                        setSubjectFilter('all');
                        setSearchQuery('');
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
              {filteredItems.map((item) => {
                const subject = subjectById.get(item.subjectId);
                const status = getItemStatus(item, today);
                const statusLabel = getItemStatusLabel(status, item, today);
                const colorInfo = subject
                  ? SUBJECT_COLOR_MAP[subject.accentColor]
                  : SUBJECT_COLOR_MAP.slate;

                const statusTextClass =
                  status === 'overdue'
                    ? 'text-red-600'
                    : status === 'due'
                      ? 'text-amber-700'
                      : status === 'new'
                        ? 'text-blue-600'
                        : 'text-emerald-700';

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors duration-150 hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2.5">
                        <h3 className="truncate font-display text-[15px] font-semibold text-slate-900">
                          {item.title}
                        </h3>
                      </div>

                      <p className="mt-1 line-clamp-1 text-sm text-slate-600">
                        {item.prompt}
                      </p>

                      {/* Unboxed Metadata Line */}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        {subject && (
                          <span className={`font-medium ${colorInfo.text}`}>
                            {subject.code || subject.name}
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{item.itemType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.estimatedMinutes} min
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Interval {formatIntervalCompact(item.interval)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Ease {item.easeFactor.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                      <span
                        className={`font-mono text-xs font-medium tabular-nums whitespace-nowrap ${statusTextClass}`}
                      >
                        {statusLabel}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartSession([item.id])}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Review
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTopic(item)}
                          aria-label={`Edit ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTopic(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Learning Streak Tracker, Daily Goals & Exam Countdowns */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Visual Learning Streak Progress Tracker */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-amber-600" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  7-Day Streak Tracker
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                {streak.currentStreak}d active
              </span>
            </div>

            {/* 7-Day Visual Progress Strip */}
            <div className="mt-4 grid grid-cols-7 gap-2">
              {streak.last7Days.map((day) => (
                <div key={day.date} className="flex flex-col items-center gap-1.5">
                  <div
                    title={`${formatShortDate(day.date)}: ${
                      day.studied ? 'Reviewed' : 'No reviews'
                    }`}
                    className={`flex h-9 w-full items-center justify-center rounded-lg border text-xs font-medium transition-colors ${
                      day.studied
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : day.isToday
                          ? 'border-dashed border-amber-400 bg-amber-50/60 text-amber-700'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {day.studied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <span className="font-mono text-[11px]">
                        {day.date.slice(8)}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      day.isToday ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {day.isToday ? 'Today' : day.weekday.slice(0, 2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Milestone Progress Bar */}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Next milestone: {nextMilestone}-day streak
                </span>
                <span className="font-mono font-medium tabular-nums text-slate-700">
                  {streak.currentStreak}/{nextMilestone}d
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-500 transition-[width] duration-300"
                  style={{ width: `${milestonePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Daily Study Goal Targets */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Daily Study Goals
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your daily card and time targets
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="daily-card-goal"
                    className="font-medium text-slate-700"
                  >
                    Card Reviews / Day
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {settings.dailyCardGoal} cards
                  </span>
                </div>
                <input
                  id="daily-card-goal"
                  type="range"
                  min={3}
                  max={40}
                  step={1}
                  value={settings.dailyCardGoal}
                  onChange={(e) =>
                    onUpdateSettings({ dailyCardGoal: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="daily-minute-goal"
                    className="font-medium text-slate-700"
                  >
                    Study Time / Day
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {settings.dailyMinuteGoal} min
                  </span>
                </div>
                <input
                  id="daily-minute-goal"
                  type="range"
                  min={15}
                  max={180}
                  step={5}
                  value={settings.dailyMinuteGoal}
                  onChange={(e) =>
                    onUpdateSettings({ dailyMinuteGoal: Number(e.target.value) })
                  }
                  className="mt-2 w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Exam Countdowns */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Exam Countdowns
              </h2>
              <span className="text-xs text-slate-500">Stability</span>
            </div>

            {upcomingExams.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Add a target exam date to any subject to track readiness milestones.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {upcomingExams.map(({ subject, daysLeft, totalItems, solidItems, dueNow }) => {
                  const color = SUBJECT_COLOR_MAP[subject.accentColor];
                  const readinessPct =
                    totalItems > 0 ? Math.round((solidItems / totalItems) * 100) : 0;

                  return (
                    <div key={subject.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {subject.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                            {subject.code ? `${subject.code} · ` : ''}
                            {formatShortDate(subject.examDate!)} · {dueNow} due
                          </p>
                        </div>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                            daysLeft <= 7
                              ? 'text-red-600'
                              : daysLeft <= 14
                                ? 'text-amber-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {daysLeft === 0
                            ? 'Today'
                            : daysLeft < 0
                              ? `${Math.abs(daysLeft)}d ago`
                              : `${daysLeft}d left`}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${color.bgSolid}`}
                            style={{ width: `${readinessPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-slate-500">
                          {solidItems}/{totalItems} stable
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
