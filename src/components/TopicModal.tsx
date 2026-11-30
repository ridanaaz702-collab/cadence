import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { StudyItem, StudyItemType, Subject } from '../types/study';
import { getTodayISO } from '../utils/sm2';

interface TopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  initialItem?: StudyItem | null;
  defaultSubjectId?: string;
  onSave: (data: {
    subjectId: string;
    title: string;
    prompt: string;
    answer: string;
    notes: string;
    itemType: StudyItemType;
    estimatedMinutes: number;
    dueDate: string;
  }) => void;
}

export function TopicModal({
  isOpen,
  onClose,
  subjects,
  initialItem,
  defaultSubjectId,
  onSave,
}: TopicModalProps) {
  const [subjectId, setSubjectId] = useState(
    initialItem?.subjectId || defaultSubjectId || subjects[0]?.id || ''
  );
  const [title, setTitle] = useState(initialItem?.title || '');
  const [prompt, setPrompt] = useState(initialItem?.prompt || '');
  const [answer, setAnswer] = useState(initialItem?.answer || '');
  const [notes, setNotes] = useState(initialItem?.notes || '');
  const [itemType, setItemType] = useState<StudyItemType>(
    initialItem?.itemType || 'concept'
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    initialItem?.estimatedMinutes || 4
  );
  const [dueDate, setDueDate] = useState(initialItem?.dueDate || getTodayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSubjectId(
      initialItem?.subjectId || defaultSubjectId || subjects[0]?.id || ''
    );
    setTitle(initialItem?.title || '');
    setPrompt(initialItem?.prompt || '');
    setAnswer(initialItem?.answer || '');
    setNotes(initialItem?.notes || '');
    setItemType(initialItem?.itemType || 'concept');
    setEstimatedMinutes(initialItem?.estimatedMinutes || 4);
    setDueDate(initialItem?.dueDate || getTodayISO());
    setError('');
  }, [isOpen, initialItem, defaultSubjectId, subjects]);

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
    if (!subjectId) {
      setError('Please select or create a subject first.');
      return;
    }
    if (!title.trim() || !prompt.trim() || !answer.trim()) {
      setError('Title, active recall question, and answer are required.');
      return;
    }
    onSave({
      subjectId,
      title: title.trim(),
      prompt: prompt.trim(),
      answer: answer.trim(),
      notes: notes.trim(),
      itemType,
      estimatedMinutes: Math.max(1, Math.min(60, Number(estimatedMinutes) || 4)),
      dueDate: dueDate || getTodayISO(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="topic-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="topic-modal-title"
            className="font-display text-base font-semibold text-slate-900"
          >
            {initialItem ? 'Edit Study Topic' : 'Add Study Topic'}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="topic-subject"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Subject
              </label>
              <select
                id="topic-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code ? `${subj.code} · ${subj.name}` : subj.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="topic-type"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Format
              </label>
              <select
                id="topic-type"
                value={itemType}
                onChange={(e) => setItemType(e.target.value as StudyItemType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="concept">Concept Recall</option>
                <option value="flashcard">Flashcard</option>
                <option value="problem">Practice Problem</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="topic-title"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Topic Title
            </label>
            <input
              id="topic-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Raft Leader Completeness Property"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="topic-prompt"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Active Recall Prompt
            </label>
            <textarea
              id="topic-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Write the question or problem you want to test yourself on..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="topic-answer"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Answer & Key Explanation
            </label>
            <textarea
              id="topic-answer"
              rows={3}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Write the concise explanation to check your recall against..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="topic-notes"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Memory Anchor / Notes (optional)
            </label>
            <input
              id="topic-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Edge cases, mnemonics, or textbook page reference"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="topic-minutes"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Estimated Study Minutes
              </label>
              <input
                id="topic-minutes"
                type="number"
                min={1}
                max={60}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="topic-due"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                First / Next Scheduled Date
              </label>
              <input
                id="topic-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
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
              {initialItem ? 'Save Changes' : 'Add Topic'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
