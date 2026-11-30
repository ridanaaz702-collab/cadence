import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Subject } from '../types/study';
import { SUBJECT_COLOR_MAP } from '../utils/colors';

interface SubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSubject?: Subject | null;
  onSave: (data: {
    name: string;
    code: string;
    examDate: string | null;
    dailyNewLimit: number;
    targetMinutesPerDay: number;
    accentColor: Subject['accentColor'];
  }) => void;
}

const COLOR_OPTIONS: Subject['accentColor'][] = [
  'blue',
  'emerald',
  'amber',
  'violet',
  'rose',
  'slate',
];

export function SubjectModal({
  isOpen,
  onClose,
  initialSubject,
  onSave,
}: SubjectModalProps) {
  const [name, setName] = useState(initialSubject?.name || '');
  const [code, setCode] = useState(initialSubject?.code || '');
  const [examDate, setExamDate] = useState(initialSubject?.examDate || '');
  const [dailyNewLimit, setDailyNewLimit] = useState(
    initialSubject?.dailyNewLimit ?? 3
  );
  const [targetMinutesPerDay, setTargetMinutesPerDay] = useState(
    initialSubject?.targetMinutesPerDay ?? 20
  );
  const [accentColor, setAccentColor] = useState<Subject['accentColor']>(
    initialSubject?.accentColor || 'blue'
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setName(initialSubject?.name || '');
    setCode(initialSubject?.code || '');
    setExamDate(initialSubject?.examDate || '');
    setDailyNewLimit(initialSubject?.dailyNewLimit ?? 3);
    setTargetMinutesPerDay(initialSubject?.targetMinutesPerDay ?? 20);
    setAccentColor(initialSubject?.accentColor || 'blue');
    setError('');
  }, [isOpen, initialSubject]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Subject name is required.');
      return;
    }
    onSave({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      examDate: examDate ? examDate : null,
      dailyNewLimit: Math.max(1, Math.min(20, Number(dailyNewLimit) || 3)),
      targetMinutesPerDay: Math.max(
        5,
        Math.min(180, Number(targetMinutesPerDay) || 20)
      ),
      accentColor,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="subject-modal-title"
            className="font-display text-base font-semibold text-slate-900"
          >
            {initialSubject ? 'Edit Subject' : 'Create Subject'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="subj-name"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Subject Name
              </label>
              <input
                id="subj-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Linear Algebra"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="subj-code"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Course Code
              </label>
              <input
                id="subj-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MATH 240"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="subj-exam"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Target Exam or Milestone Date (optional)
            </label>
            <input
              id="subj-exam"
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="subj-mins"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Daily Budget (min)
              </label>
              <input
                id="subj-mins"
                type="number"
                min={5}
                max={180}
                value={targetMinutesPerDay}
                onChange={(e) => setTargetMinutesPerDay(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="subj-new-limit"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                New Topics / Day
              </label>
              <input
                id="subj-new-limit"
                type="number"
                min={1}
                max={20}
                value={dailyNewLimit}
                onChange={(e) => setDailyNewLimit(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700">
              Color Marker
            </span>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((col) => {
                const info = SUBJECT_COLOR_MAP[col];
                const selected = accentColor === col;
                return (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setAccentColor(col)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-sm ${info.bgSolid}`}
                      aria-hidden="true"
                    />
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {initialSubject ? 'Save Subject' : 'Create Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
