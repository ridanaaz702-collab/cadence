import React, { useMemo, useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { ReviewLog, StudyItem, StudyStoreState, Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';
import {
  addDaysISO,
  estimateRetention,
  formatShortDate,
  getItemStatus,
  getTodayISO,
} from '../utils/sm2';

interface InsightsViewProps {
  subjects: Subject[];
  items: StudyItem[];
  reviewLogs: ReviewLog[];
  fullState: StudyStoreState;
  onImportState: (state: StudyStoreState) => boolean;
  onResetSampleData: () => void;
  onClearAllData: () => void;
}

export function InsightsView({
  subjects,
  items,
  reviewLogs,
  fullState,
  onImportState,
  onResetSampleData,
  onClearAllData,
}: InsightsViewProps) {
  const today = getTodayISO();
  const [simEase, setSimEase] = useState(2.5);
  const [importFeedback, setImportFeedback] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 12-week (84-day) study consistency heatmap
  const heatmapDays = useMemo(() => {
    const byDate = new Map<string, { count: number; minutes: number }>();
    reviewLogs.forEach((log) => {
      const prev = byDate.get(log.date) || { count: 0, minutes: 0 };
      byDate.set(log.date, {
        count: prev.count + 1,
        minutes: prev.minutes + log.minutesSpent,
      });
    });

    const cells = [];
    for (let offset = -83; offset <= 0; offset++) {
      const date = addDaysISO(today, offset);
      const data = byDate.get(date) || { count: 0, minutes: 0 };
      cells.push({
        date,
        count: data.count,
        minutes: data.minutes,
      });
    }
    return cells;
  }, [reviewLogs, today]);

  const metrics = useMemo(() => {
    const totalReviews = reviewLogs.length;
    const positiveReviews = reviewLogs.filter((l) => l.rating >= 3).length;
    const retentionRate =
      totalReviews > 0 ? Math.round((positiveReviews / totalReviews) * 100) : 0;
    const avgEase =
      items.length > 0
        ? items.reduce((s, i) => s + i.easeFactor, 0) / items.length
        : 2.5;
    const masteredCount = items.filter(
      (i) => getItemStatus(i, today) === 'mastered'
    ).length;

    // Active day streak ending today or yesterday
    const activeDates = new Set(reviewLogs.map((l) => l.date));
    let streak = 0;
    let cursor = activeDates.has(today) ? 0 : -1;
    while (activeDates.has(addDaysISO(today, cursor))) {
      streak += 1;
      cursor -= 1;
    }

    return {
      totalReviews,
      retentionRate,
      avgEase,
      masteredCount,
      streak,
    };
  }, [reviewLogs, items, today]);

  const subjectRows = useMemo(() => {
    return subjects.map((subj) => {
      const subjItems = items.filter((i) => i.subjectId === subj.id);
      const mastered = subjItems.filter(
        (i) => getItemStatus(i, today) === 'mastered'
      ).length;
      const avgInterval =
        subjItems.length > 0
          ? Math.round(
              subjItems.reduce((s, i) => s + i.interval, 0) / subjItems.length
            )
          : 0;
      const avgEase =
        subjItems.length > 0
          ? subjItems.reduce((s, i) => s + i.easeFactor, 0) / subjItems.length
          : 2.5;
      const totalLapses = subjItems.reduce((s, i) => s + i.lapses, 0);
      return {
        subject: subj,
        count: subjItems.length,
        mastered,
        avgInterval,
        avgEase,
        totalLapses,
      };
    });
  }, [subjects, items, today]);

  // Interactive Forgetting Curve SVG points across 30 days
  const curveData = useMemo(() => {
    // Repetitions schedule based on simEase: Rep1=1d, Rep2=6d, Rep3=round(6*ease)
    const r1Day = 1;
    const r2Day = 1 + 6;
    const r3Day = r2Day + Math.round(6 * simEase);
    const totalDays = 30;
    const width = 640;
    const height = 210;
    const padLeft = 40;
    const padRight = 16;
    const padTop = 16;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const toX = (day: number) => padLeft + (day / totalDays) * plotW;
    const toY = (ret: number) => padTop + (1 - ret) * plotH;

    // Unreviewed decay curve from Day 0 (stability = 1.5 days)
    const unreviewedPts: string[] = [];
    for (let d = 0; d <= totalDays; d += 0.5) {
      const r = estimateRetention(d, 1.8);
      unreviewedPts.push(`${toX(d).toFixed(1)},${toY(r).toFixed(1)}`);
    }

    // Spaced repetition sawtooth curve resetting to 100% at each review with growing stability
    const spacedPts: string[] = [];
    for (let d = 0; d <= totalDays; d += 0.25) {
      let ret: number;
      if (d < r1Day) {
        ret = estimateRetention(d, 1.8);
      } else if (d < r2Day) {
        ret = estimateRetention(d - r1Day, 6);
      } else if (d < r3Day) {
        ret = estimateRetention(d - r2Day, Math.round(6 * simEase));
      } else {
        ret = estimateRetention(
          d - r3Day,
          Math.round(6 * simEase * simEase)
        );
      }
      spacedPts.push(`${toX(d).toFixed(1)},${toY(ret).toFixed(1)}`);
    }

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotH,
      toX,
      toY,
      unreviewedPath: `M ${unreviewedPts.join(' L ')}`,
      spacedPath: `M ${spacedPts.join(' L ')}`,
      reviewDays: [r1Day, r2Day, r3Day].filter((d) => d <= totalDays),
    };
  }, [simEase]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(fullState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-study-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const ok = onImportState(parsed);
        setImportFeedback(
          ok
            ? 'Study backup restored successfully.'
            : 'Invalid backup file format.'
        );
      } catch {
        setImportFeedback('Could not read JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-slate-500">
          Memory Stability & Consistency
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Learning Insights
        </h1>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <section className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 lg:grid-cols-4 lg:divide-y-0 lg:divide-x">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Recall Success</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {metrics.retentionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Good or Easy across {metrics.totalReviews} reviews
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Study Streak</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {metrics.streak} days
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Consecutive active days
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Mastered Topics</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {metrics.masteredCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {items.length}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Interval 21+ days & 3+ reps
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Mean Ease Factor</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {metrics.avgEase.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            SM-2 baseline is 2.50
          </p>
        </div>
      </section>

      {/* 2-Column Analytics: Consistency Heatmap + Retention Curve */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* 12-Week Study Consistency Heatmap */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              12-Week Study Consistency
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              84 days
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Daily completed spaced repetition reviews
          </p>

          <div className="mt-5 grid grid-cols-12 gap-1.5">
            {heatmapDays.map((cell) => {
              const level =
                cell.count === 0
                  ? 'bg-slate-100'
                  : cell.count <= 2
                    ? 'bg-blue-200'
                    : cell.count <= 4
                      ? 'bg-blue-400'
                      : 'bg-blue-600';

              return (
                <div
                  key={cell.date}
                  title={`${formatShortDate(cell.date)}: ${cell.count} reviews (${cell.minutes} min)`}
                  className={`aspect-square rounded-[3px] ${level} transition-colors`}
                />
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
            <span>12 weeks ago</span>
            <div className="flex items-center gap-1.5">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-100" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-blue-200" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-blue-400" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-blue-600" />
              <span>More</span>
            </div>
            <span>Today</span>
          </div>
        </section>

        {/* Interactive SM-2 Retention Curve */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                SM-2 Memory Stability Curve
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Each timed review resets recall to 100% and flattens decay
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label
                htmlFor="sim-ease-slider"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                Ease: <span className="font-mono tabular-nums text-slate-900">{simEase.toFixed(2)}</span>
              </label>
              <input
                id="sim-ease-slider"
                type="range"
                min={1.4}
                max={3.0}
                step={0.1}
                value={simEase}
                onChange={(e) => setSimEase(Number(e.target.value))}
                className="w-28 accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox={`0 0 ${curveData.width} ${curveData.height}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Comparison of memory retention decay without review versus spaced repetition intervals"
            >
              {/* Horizontal grid lines */}
              {[0.25, 0.5, 0.75, 1].map((val) => {
                const y = curveData.toY(val);
                return (
                  <g key={val}>
                    <line
                      x1={curveData.padLeft}
                      x2={curveData.width - curveData.padRight}
                      y1={y}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={val === 0.75 ? '4 4' : undefined}
                    />
                    <text
                      x={curveData.padLeft - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-slate-400 font-mono text-[10px]"
                    >
                      {Math.round(val * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* X-axis day markers */}
              {[0, 5, 10, 15, 20, 25, 30].map((d) => (
                <text
                  key={d}
                  x={curveData.toX(d)}
                  y={curveData.height - 8}
                  textAnchor="middle"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  Day {d}
                </text>
              ))}

              {/* Unreviewed decay curve */}
              <path
                d={curveData.unreviewedPath}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="2"
                strokeDasharray="5 4"
              />

              {/* Spaced repetition curve */}
              <path
                d={curveData.spacedPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.5"
              />

              {/* Review markers */}
              {curveData.reviewDays.map((day, idx) => (
                <circle
                  key={day}
                  cx={curveData.toX(day)}
                  cy={curveData.toY(1)}
                  r={4}
                  fill="#2563eb"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                >
                  <title>{`Review ${idx + 1} on Day ${day}`}</title>
                </circle>
              ))}
            </svg>

            <div className="mt-2 flex flex-wrap items-center gap-6 text-xs text-slate-600">
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-4 bg-blue-600" />
                With SM-2 Spaced Reviews (Days {curveData.reviewDays.join(', ')})
              </span>
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-300" />
                Single Study Session (Unreviewed Decay)
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Subject Mastery Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Subject Mastery Breakdown
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Subject</th>
                <th className="px-6 py-3 text-right">Topics</th>
                <th className="px-6 py-3 text-right">Mastered</th>
                <th className="px-6 py-3 text-right">Avg Interval</th>
                <th className="px-6 py-3 text-right">Mean Ease</th>
                <th className="px-6 py-3 text-right">Lapses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {subjectRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-slate-500"
                  >
                    No subjects available yet.
                  </td>
                </tr>
              ) : (
                subjectRows.map(
                  ({
                    subject,
                    count,
                    mastered,
                    avgInterval,
                    avgEase,
                    totalLapses,
                  }) => {
                    const color = SUBJECT_COLOR_MAP[subject.accentColor];
                    return (
                      <tr key={subject.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5">
                          <span className={`font-mono text-xs font-medium ${color.text}`}>
                            {subject.code || 'COURSE'}
                          </span>
                          <span className="mx-2 text-slate-300">/</span>
                          <span className="font-medium text-slate-900">
                            {subject.name}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {count}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {mastered}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {avgInterval}d
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {avgEase.toFixed(2)}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {totalLapses}
                        </td>
                      </tr>
                    );
                  }
                )
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Data Backup & Workspace Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Study Data & Backup
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Your subjects, SM-2 intervals, and review logs are saved automatically in this browser.
            </p>
            {importFeedback && (
              <p className="mt-2 text-xs font-medium text-blue-700">
                {importFeedback}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>

            <button
              type="button"
              onClick={onResetSampleData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Sample Deck
            </button>

            <button
              type="button"
              onClick={onClearAllData}
              className="rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Start Blank
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
