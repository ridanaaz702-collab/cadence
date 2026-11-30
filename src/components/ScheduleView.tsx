import { useMemo, useState } from 'react';
import { CalendarArrowUp } from 'lucide-react';
import { StudyItem, StudySettings, Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';
import {
  addDaysISO,
  formatIntervalCompact,
  formatShortDate,
  formatWeekdayShort,
  getTodayISO,
} from '../utils/sm2';

interface ScheduleViewProps {
  subjects: Subject[];
  items: StudyItem[];
  settings: StudySettings;
  onPullForward: (itemId: string) => void;
  onStartSession: (itemIds: string[]) => void;
}

export function ScheduleView({
  subjects,
  items,
  settings,
  onPullForward,
  onStartSession,
}: ScheduleViewProps) {
  const today = getTodayISO();
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const subjectById = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  const forecastDays = useMemo(() => {
    const days = [];
    for (let offset = 0; offset < 14; offset++) {
      const iso = addDaysISO(today, offset);
      const dayItems = items.filter((item) => {
        if (offset === 0) {
          // Day 0 includes overdue + due today
          return item.dueDate <= today;
        }
        return item.dueDate === iso;
      });
      const totalMinutes = dayItems.reduce(
        (sum, i) => sum + i.estimatedMinutes,
        0
      );
      const examsOnDay = subjects.filter((s) => s.examDate === iso);
      days.push({
        iso,
        offset,
        label: offset === 0 ? 'Today' : formatWeekdayShort(iso),
        shortDate: formatShortDate(iso),
        items: dayItems,
        count: dayItems.length,
        totalMinutes,
        examsOnDay,
      });
    }
    return days;
  }, [items, subjects, today]);

  const maxMinutesInWindow = useMemo(() => {
    const maxDay = Math.max(
      settings.dailyMinuteGoal,
      ...forecastDays.map((d) => d.totalMinutes)
    );
    return Math.max(30, maxDay);
  }, [forecastDays, settings.dailyMinuteGoal]);

  const selectedDayData = useMemo(() => {
    return (
      forecastDays.find((d) => d.iso === selectedDate) || forecastDays[0]
    );
  }, [forecastDays, selectedDate]);

  const totalNext14Items = forecastDays.reduce((s, d) => s + d.count, 0);
  const totalNext14Minutes = forecastDays.reduce(
    (s, d) => s + d.totalMinutes,
    0
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Spaced Repetition Workload Forecast
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            14-Day Schedule
          </h1>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500 font-mono tabular-nums">
          <span>{totalNext14Items} reviews scheduled</span>
          <span aria-hidden="true">·</span>
          <span>{totalNext14Minutes} min total</span>
          <span aria-hidden="true">·</span>
          <span>Goal {settings.dailyMinuteGoal} min/day</span>
        </div>
      </div>

      {/* 14-Day Interactive Bar Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Daily Review Load (Minutes)
          </h2>
          <span className="text-xs text-slate-500">
            Click any day to inspect scheduled topics or pull reviews forward
          </span>
        </div>

        <div className="relative mt-6">
          {/* Daily Budget Threshold Line */}
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400"
            style={{
              bottom: `${
                36 +
                (settings.dailyMinuteGoal / maxMinutesInWindow) * 160
              }px`,
            }}
          >
            <span className="absolute -top-4 right-0 bg-white px-1 font-mono text-[10px] text-amber-700 tabular-nums">
              {settings.dailyMinuteGoal}m goal
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:grid-cols-14 sm:gap-2.5">
            {forecastDays.map((day) => {
              const isSelected = day.iso === selectedDayData.iso;
              const barHeightPx = Math.max(
                day.count > 0 ? 10 : 3,
                Math.round((day.totalMinutes / maxMinutesInWindow) * 160)
              );
              const overGoal = day.totalMinutes > settings.dailyMinuteGoal;

              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => setSelectedDate(day.iso)}
                  className={`group flex flex-col items-center rounded-lg p-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/80 ring-1 ring-blue-600'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-[168px] w-full items-end justify-center pb-1">
                    <div
                      className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${
                        day.count === 0
                          ? 'bg-slate-100'
                          : overGoal
                            ? 'bg-amber-500'
                            : isSelected
                              ? 'bg-blue-600'
                              : 'bg-slate-700 group-hover:bg-blue-600'
                      }`}
                      style={{ height: `${barHeightPx}px` }}
                    />
                  </div>

                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      isSelected ? 'text-blue-700' : 'text-slate-700'
                    }`}
                  >
                    {day.totalMinutes}m
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium text-slate-600">
                    {day.label}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-slate-400">
                    {day.shortDate.split(' ')[1]}
                  </span>
                  {day.examsOnDay.length > 0 && (
                    <span className="mt-1 font-mono text-[9px] font-semibold text-red-600">
                      EXAM
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Selected Day Agenda */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {selectedDayData.offset === 0
                ? `Today (${selectedDayData.shortDate})`
                : `${selectedDayData.label}, ${selectedDayData.shortDate}`}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              {selectedDayData.count} topics · {selectedDayData.totalMinutes}{' '}
              estimated minutes
            </p>
          </div>

          {selectedDayData.offset === 0 && selectedDayData.count > 0 && (
            <button
              type="button"
              onClick={() =>
                onStartSession(selectedDayData.items.map((i) => i.id))
              }
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Start Day&apos;s Queue
            </button>
          )}
        </div>

        {selectedDayData.examsOnDay.length > 0 && (
          <div className="rounded-xl border border-red-200 bg-red-50/70 px-5 py-3 text-sm text-red-900">
            <span className="font-semibold">Scheduled Exam: </span>
            {selectedDayData.examsOnDay
              .map((e) => (e.code ? `${e.code} (${e.name})` : e.name))
              .join(', ')}
          </div>
        )}

        {selectedDayData.items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No reviews scheduled for {selectedDayData.shortDate}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              As you complete reviews or add new topics, intervals will populate this date.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
            {selectedDayData.items.map((item) => {
              const subject = subjectById.get(item.subjectId);
              const color = subject
                ? SUBJECT_COLOR_MAP[subject.accentColor]
                : SUBJECT_COLOR_MAP.slate;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-sm font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                      {subject && (
                        <span className={`font-sans font-medium ${color.text}`}>
                          {subject.code || subject.name}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{item.estimatedMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>Interval {formatIntervalCompact(item.interval)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Ease {item.easeFactor.toFixed(2)}</span>
                    </div>
                  </div>

                  {selectedDayData.offset > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        onPullForward(item.id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CalendarArrowUp className="h-3.5 w-3.5" />
                      Move to Today
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartSession([item.id])}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Review Now
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
