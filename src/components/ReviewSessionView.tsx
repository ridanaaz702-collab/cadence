import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Pause, Play, RotateCcw } from 'lucide-react';
import { RecallRating, StudyItem, Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';
import { formatInterval, getTodayISO, previewAllRatings } from '../utils/sm2';

interface ReviewSessionViewProps {
  queueIds: string[];
  items: StudyItem[];
  subjects: Subject[];
  maxIntervalDays: number;
  onRecordReview: (itemId: string, rating: RecallRating, minutesSpent: number) => void;
  onFinish: () => void;
  onGoToSchedule: () => void;
}

interface SessionResult {
  itemId: string;
  title: string;
  rating: RecallRating;
  nextInterval: number;
}

export function ReviewSessionView({
  queueIds,
  items,
  subjects,
  maxIntervalDays,
  onRecordReview,
  onFinish,
  onGoToSchedule,
}: ReviewSessionViewProps) {
  const [sessionQueue, setSessionQueue] = useState<string[]>(queueIds);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [itemStartSeconds, setItemStartSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [results, setResults] = useState<SessionResult[]>([]);

  const today = getTodayISO();

  useEffect(() => {
    if (isPaused || currentIndex >= sessionQueue.length) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaused, currentIndex, sessionQueue.length]);

  const currentItem = useMemo(() => {
    const id = sessionQueue[currentIndex];
    return items.find((i) => i.id === id) || null;
  }, [sessionQueue, currentIndex, items]);

  const currentSubject = useMemo(() => {
    if (!currentItem) return null;
    return subjects.find((s) => s.id === currentItem.subjectId) || null;
  }, [currentItem, subjects]);

  const previews = useMemo(() => {
    if (!currentItem) return null;
    return previewAllRatings(currentItem, today, maxIntervalDays);
  }, [currentItem, today, maxIntervalDays]);

  const handleRate = useCallback(
    (rating: RecallRating) => {
      if (!currentItem || !previews) return;
      const spentSec = Math.max(15, elapsedSeconds - itemStartSeconds);
      const spentMins = Math.max(1, Math.round(spentSec / 60));

      onRecordReview(currentItem.id, rating, spentMins);

      setResults((prev) => [
        ...prev,
        {
          itemId: currentItem.id,
          title: currentItem.title,
          rating,
          nextInterval: previews[rating].interval,
        },
      ]);

      // If rated "Again", re-queue at the end of this session for same-session reinforcement
      if (rating === 1) {
        setSessionQueue((prev) => [...prev, currentItem.id]);
      }

      setIsRevealed(false);
      setItemStartSeconds(elapsedSeconds);
      setCurrentIndex((prev) => prev + 1);
    },
    [currentItem, previews, elapsedSeconds, itemStartSeconds, onRecordReview]
  );

  // Keyboard shortcuts: Space to reveal, 1-4 to rate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (currentIndex >= sessionQueue.length) return;

      if (!isRevealed && (e.code === 'Space' || e.key === 'Enter')) {
        e.preventDefault();
        setIsRevealed(true);
        return;
      }

      if (isRevealed) {
        if (e.key === '1') handleRate(1);
        else if (e.key === '2') handleRate(2);
        else if (e.key === '3') handleRate(3);
        else if (e.key === '4') handleRate(4);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, sessionQueue.length, isRevealed, handleRate]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Session Complete Screen
  if (currentIndex >= sessionQueue.length || !currentItem) {
    const totalReviewed = results.length;
    const accurateCount = results.filter((r) => r.rating >= 3).length;
    const accuracyPct =
      totalReviewed > 0 ? Math.round((accurateCount / totalReviewed) * 100) : 100;

    return (
      <div className="mx-auto max-w-2xl py-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <h1 className="font-display text-xl font-bold text-slate-900">
              Study Session Complete
            </h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Every reviewed topic has been rescheduled using your SM-2 recall calibration.
          </p>

          <div className="mt-6 grid grid-cols-3 rounded-lg border border-slate-200 divide-x divide-slate-200">
            <div className="p-4">
              <p className="text-xs text-slate-500">Reviews Logged</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {totalReviewed}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Recall Rate</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {accuracyPct}%
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Focus Time</p>
              <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
                {formatTimer(elapsedSeconds)}
              </p>
            </div>
          </div>

          {results.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xs font-semibold text-slate-500">
                Updated Intervals
              </h2>
              <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                {results.map((res, idx) => {
                  const ratingLabel =
                    res.rating === 1
                      ? 'Again'
                      : res.rating === 2
                        ? 'Hard'
                        : res.rating === 3
                          ? 'Good'
                          : 'Easy';
                  const ratingColor =
                    res.rating === 1
                      ? 'text-red-600'
                      : res.rating === 2
                        ? 'text-amber-700'
                        : res.rating === 3
                          ? 'text-emerald-700'
                          : 'text-blue-600';

                  return (
                    <div
                      key={`${res.itemId}-${idx}`}
                      className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
                    >
                      <span className="truncate font-medium text-slate-800">
                        {res.title}
                      </span>
                      <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
                        <span className={`font-medium ${ratingColor}`}>
                          {ratingLabel}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="text-slate-700">
                          {formatInterval(res.nextInterval)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={onGoToSchedule}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              View 14-Day Forecast
            </button>
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Back to Today
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round(
    (currentIndex / Math.max(1, sessionQueue.length)) * 100
  );
  const colorInfo = currentSubject
    ? SUBJECT_COLOR_MAP[currentSubject.accentColor]
    : SUBJECT_COLOR_MAP.slate;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      {/* Session Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
            Item {currentIndex + 1} of {sessionQueue.length}
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Space to reveal · Keys 1–4 to rate recall
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-sm tabular-nums text-slate-700">
            {formatTimer(elapsedSeconds)}
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume timer' : 'Pause timer'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </>
            )}
          </button>
        </div>
      </div>

      {/* Progress Rail */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Active Recall Card */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {/* Card Metadata Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4 text-xs text-slate-500 sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            {currentSubject && (
              <span className={`font-semibold ${colorInfo.text}`}>
                {currentSubject.code
                  ? `${currentSubject.code} · ${currentSubject.name}`
                  : currentSubject.name}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span className="capitalize">{currentItem.itemType}</span>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span>Rep {currentItem.repetitions}</span>
            <span aria-hidden="true">·</span>
            <span>Ease {currentItem.easeFactor.toFixed(2)}</span>
            {currentItem.lapses > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700">
                  {currentItem.lapses} lapses
                </span>
              </>
            )}
          </div>
        </div>

        {/* Prompt Surface */}
        <div className="px-6 py-8 sm:px-8">
          <h1 className="font-display text-xl font-bold text-slate-900 sm:text-2xl text-balance">
            {currentItem.title}
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-700">
            {currentItem.prompt}
          </p>

          {!isRevealed ? (
            <div className="mt-8 border-t border-slate-100 pt-6 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Try recalling the full explanation before revealing.
              </span>
              <button
                type="button"
                onClick={() => setIsRevealed(true)}
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Reveal Answer & Notes
              </button>
            </div>
          ) : (
            <div className="mt-8 border-t border-slate-200 pt-6 space-y-5">
              <div>
                <h2 className="text-xs font-semibold text-slate-500">
                  Answer & Key Explanation
                </h2>
                <p className="mt-2 text-base leading-relaxed text-slate-900">
                  {currentItem.answer}
                </p>
              </div>

              {currentItem.notes && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Memory Anchor
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {currentItem.notes}
                  </p>
                </div>
              )}

              {/* SM-2 Rating Controls */}
              <div className="pt-2">
                <p className="mb-3 text-xs font-medium text-slate-500">
                  Rate how accurately you recalled this concept:
                </p>

                {previews && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => handleRate(1)}
                      className="flex flex-col items-start rounded-lg border border-red-200 bg-white px-4 py-3 text-left hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm font-semibold text-red-700">
                          Again
                        </span>
                        <span className="font-mono text-[11px] text-red-400">
                          1
                        </span>
                      </div>
                      <span className="mt-1 flex items-center gap-1 font-mono text-xs tabular-nums text-slate-500">
                        <RotateCcw className="h-3 w-3" />
                        Re-queue · {formatInterval(previews[1].interval)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRate(2)}
                      className="flex flex-col items-start rounded-lg border border-amber-200 bg-white px-4 py-3 text-left hover:bg-amber-50 transition-colors cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm font-semibold text-amber-800">
                          Hard
                        </span>
                        <span className="font-mono text-[11px] text-amber-500">
                          2
                        </span>
                      </div>
                      <span className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                        In {formatInterval(previews[2].interval)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRate(3)}
                      className="flex flex-col items-start rounded-lg border border-emerald-200 bg-white px-4 py-3 text-left hover:bg-emerald-50 transition-colors cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm font-semibold text-emerald-700">
                          Good
                        </span>
                        <span className="font-mono text-[11px] text-emerald-500">
                          3
                        </span>
                      </div>
                      <span className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                        In {formatInterval(previews[3].interval)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRate(4)}
                      className="flex flex-col items-start rounded-lg border border-blue-200 bg-white px-4 py-3 text-left hover:bg-blue-50 transition-colors cursor-pointer"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm font-semibold text-blue-700">
                          Easy
                        </span>
                        <span className="font-mono text-[11px] text-blue-400">
                          4
                        </span>
                      </div>
                      <span className="mt-1 font-mono text-xs tabular-nums text-slate-500">
                        In {formatInterval(previews[4].interval)}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
