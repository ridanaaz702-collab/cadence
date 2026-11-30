import { useMemo, useState } from 'react';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { StudyItem, Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';
import {
  diffDaysISO,
  formatIntervalCompact,
  formatShortDate,
  getItemStatus,
  getItemStatusLabel,
  getTodayISO,
} from '../utils/sm2';

interface SubjectsViewProps {
  subjects: Subject[];
  items: StudyItem[];
  onAddSubject: () => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (id: string) => void;
  onAddTopic: (defaultSubjectId?: string) => void;
  onEditTopic: (item: StudyItem) => void;
  onDeleteTopic: (id: string) => void;
  onStartSession: (itemIds: string[]) => void;
}

type MasteryFilter = 'all' | 'due' | 'learning' | 'mastered';

export function SubjectsView({
  subjects,
  items,
  onAddSubject,
  onEditSubject,
  onDeleteSubject,
  onAddTopic,
  onEditTopic,
  onDeleteTopic,
  onStartSession,
}: SubjectsViewProps) {
  const today = getTodayISO();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || ''
  );
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');

  const activeSubject = useMemo(() => {
    return (
      subjects.find((s) => s.id === selectedSubjectId) || subjects[0] || null
    );
  }, [subjects, selectedSubjectId]);

  const subjectSummaries = useMemo(() => {
    return subjects.map((subj) => {
      const subjItems = items.filter((i) => i.subjectId === subj.id);
      const dueCount = subjItems.filter((i) => {
        const st = getItemStatus(i, today);
        return st === 'overdue' || st === 'due' || st === 'new';
      }).length;
      const masteredCount = subjItems.filter(
        (i) => getItemStatus(i, today) === 'mastered'
      ).length;
      return {
        subject: subj,
        totalCount: subjItems.length,
        dueCount,
        masteredCount,
      };
    });
  }, [subjects, items, today]);

  const activeItems = useMemo(() => {
    if (!activeSubject) return [];
    return items
      .filter((i) => i.subjectId === activeSubject.id)
      .filter((i) => {
        const st = getItemStatus(i, today);
        if (masteryFilter === 'due') {
          return st === 'overdue' || st === 'due' || st === 'new';
        }
        if (masteryFilter === 'learning') {
          return st === 'scheduled';
        }
        if (masteryFilter === 'mastered') {
          return st === 'mastered';
        }
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [activeSubject, items, masteryFilter, today]);

  const activeDueIds = useMemo(() => {
    if (!activeSubject) return [];
    return items
      .filter((i) => i.subjectId === activeSubject.id)
      .filter((i) => {
        const st = getItemStatus(i, today);
        return st === 'overdue' || st === 'due' || st === 'new';
      })
      .map((i) => i.id);
  }, [activeSubject, items, today]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Curriculum & Topic Decks
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Subjects
          </h1>
        </div>

        <button
          type="button"
          onClick={onAddSubject}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Subject
        </button>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <h2 className="font-display text-base font-semibold text-slate-900">
            No subjects created yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Organize your spaced repetition topics by course, exam, or skill area.
          </p>
          <button
            type="button"
            onClick={onAddSubject}
            className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Create First Subject
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Subject List */}
          <aside className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200 lg:col-span-4">
            {subjectSummaries.map(
              ({ subject, totalCount, dueCount, masteredCount }) => {
                const isSelected = activeSubject?.id === subject.id;
                const color = SUBJECT_COLOR_MAP[subject.accentColor];
                const daysLeft = subject.examDate
                  ? diffDaysISO(today, subject.examDate)
                  : null;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => setSelectedSubjectId(subject.id)}
                    className={`w-full px-5 py-4 text-left transition-colors duration-150 cursor-pointer ${
                      isSelected ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-xs shrink-0 ${color.bgSolid}`}
                            aria-hidden="true"
                          />
                          <span className="font-mono text-xs font-medium text-slate-500">
                            {subject.code || 'COURSE'}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-display text-sm font-semibold text-slate-900">
                          {subject.name}
                        </p>
                      </div>

                      {dueCount > 0 && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 whitespace-nowrap shrink-0">
                          {dueCount} due
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                      <span>{totalCount} topics</span>
                      <span aria-hidden="true">·</span>
                      <span>{masteredCount} mastered</span>
                      {daysLeft !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {daysLeft >= 0
                              ? `Exam ${daysLeft}d`
                              : 'Exam passed'}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              }
            )}
          </aside>

          {/* Right: Active Subject Detail & Topics */}
          {activeSubject && (
            <section className="space-y-5 lg:col-span-8">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span
                        className={`font-semibold ${
                          SUBJECT_COLOR_MAP[activeSubject.accentColor].text
                        }`}
                      >
                        {activeSubject.code || 'SUBJECT'}
                      </span>
                      {activeSubject.examDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Exam {formatShortDate(activeSubject.examDate)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Budget {activeSubject.targetMinutesPerDay} min/day
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-slate-900">
                      {activeSubject.name}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {activeDueIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onStartSession(activeDueIds)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Study Due ({activeDueIds.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAddTopic(activeSubject.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSubject(activeSubject)}
                      aria-label={`Edit ${activeSubject.name}`}
                      className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSubject(activeSubject.id)}
                      aria-label={`Delete ${activeSubject.name}`}
                      className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Mastery Filter Tabs */}
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div
                    role="tablist"
                    aria-label="Filter subject topics"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1"
                  >
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'due', label: 'Due / New' },
                        { id: 'learning', label: 'In Progress' },
                        { id: 'mastered', label: 'Mastered (21d+)' },
                      ] as { id: MasteryFilter; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={masteryFilter === tab.id}
                        onClick={() => setMasteryFilter(tab.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          masteryFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Topics Table/List */}
              {activeItems.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center">
                  <p className="text-sm font-medium text-slate-900">
                    No topics in this view
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add study cards or switch the filter above.
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddTopic(activeSubject.id)}
                    className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Add Topic to {activeSubject.code || activeSubject.name}
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-200">
                  {activeItems.map((item) => {
                    const status = getItemStatus(item, today);
                    const statusLabel = getItemStatusLabel(status, item, today);
                    const statusColor =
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
                        className="flex flex-col gap-3 px-5 py-4 hover:bg-slate-50/70 transition-colors sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-display text-sm font-semibold text-slate-900">
                            {item.title}
                          </h3>
                          <p className="mt-1 line-clamp-1 text-xs text-slate-600">
                            {item.prompt}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                            <span className="capitalize font-sans">
                              {item.itemType}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.estimatedMinutes} min</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Interval {formatIntervalCompact(item.interval)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Ease {item.easeFactor.toFixed(2)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.repetitions} reps</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 sm:justify-end shrink-0">
                          <span
                            className={`font-mono text-xs font-medium tabular-nums ${statusColor}`}
                          >
                            {statusLabel}
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onStartSession([item.id])}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-600 hover:text-blue-600 transition-colors cursor-pointer"
                            >
                              Study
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
          )}
        </div>
      )}
    </div>
  );
}
