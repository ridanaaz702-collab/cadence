import { useEffect, useState } from 'react';
import { createSeedState } from '../data/seedData';
import {
  RecallRating,
  ReviewLog,
  StudyItem,
  StudySettings,
  StudyStoreState,
  Subject,
} from '../types/study';
import { getTodayISO, updateReviewQueue } from '../utils/sm2';

const STORAGE_KEY = 'cadence_study_planner_v1';

function loadInitialState(): StudyStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyStoreState;
      if (
        parsed &&
        Array.isArray(parsed.subjects) &&
        Array.isArray(parsed.items) &&
        Array.isArray(parsed.reviewLogs) &&
        parsed.settings
      ) {
        return {
          ...parsed,
          settings: {
            dailyMinuteGoal: parsed.settings.dailyMinuteGoal ?? 45,
            dailyCardGoal: parsed.settings.dailyCardGoal ?? 8,
            dailyNewItemGoal: parsed.settings.dailyNewItemGoal ?? 5,
            maximumIntervalDays: parsed.settings.maximumIntervalDays ?? 365,
          },
        };
      }
    }
  } catch {
    // Fall back to seed data if storage is unavailable or corrupted
  }
  return createSeedState();
}

export function useStudyStore() {
  const [state, setState] = useState<StudyStoreState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const addSubject = (
    input: Omit<Subject, 'id' | 'createdAt'>
  ): Subject => {
    const newSubject: Subject = {
      ...input,
      id: `subj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: getTodayISO(),
    };
    setState((prev) => ({
      ...prev,
      subjects: [...prev.subjects, newSubject],
    }));
    return newSubject;
  };

  const updateSubject = (
    id: string,
    updates: Partial<Omit<Subject, 'id' | 'createdAt'>>
  ) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));
  };

  const deleteSubject = (id: string) => {
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
      items: prev.items.filter((item) => item.subjectId !== id),
      reviewLogs: prev.reviewLogs.filter((log) => log.subjectId !== id),
    }));
  };

  const addItem = (
    input: Pick<
      StudyItem,
      'subjectId' | 'title' | 'prompt' | 'answer' | 'notes' | 'itemType' | 'estimatedMinutes'
    > & { dueDate?: string }
  ): StudyItem => {
    const today = getTodayISO();
    const newItem: StudyItem = {
      ...input,
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      lapses: 0,
      dueDate: input.dueDate || today,
      lastReviewedDate: null,
      history: [],
      createdAt: today,
    };
    setState((prev) => ({
      ...prev,
      items: [newItem, ...prev.items],
    }));
    return newItem;
  };

  const updateItem = (
    id: string,
    updates: Partial<
      Pick<
        StudyItem,
        | 'subjectId'
        | 'title'
        | 'prompt'
        | 'answer'
        | 'notes'
        | 'itemType'
        | 'estimatedMinutes'
        | 'dueDate'
      >
    >
  ) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    }));
  };

  const deleteItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
      reviewLogs: prev.reviewLogs.filter((log) => log.itemId !== id),
    }));
  };

  const recordReview = (
    itemId: string,
    rating: RecallRating,
    minutesSpent: number
  ) => {
    const today = getTodayISO();
    setState((prev) => {
      const target = prev.items.find((i) => i.id === itemId);
      if (!target) return prev;

      const { updatedItems, nextResult } = updateReviewQueue(
        prev.items,
        itemId,
        rating,
        today,
        prev.settings.maximumIntervalDays
      );

      if (!nextResult) return prev;

      const newLog: ReviewLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: target.id,
        subjectId: target.subjectId,
        date: today,
        rating,
        minutesSpent: Math.max(1, Math.round(minutesSpent)),
        intervalBefore: target.interval,
        intervalAfter: nextResult.interval,
        timestamp: new Date().toISOString(),
      };

      return {
        ...prev,
        items: updatedItems,
        reviewLogs: [...prev.reviewLogs, newLog],
      };
    });
  };

  const pullForwardToToday = (itemId: string) => {
    const today = getTodayISO();
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, dueDate: today } : item
      ),
    }));
  };

  const updateSettings = (updates: Partial<StudySettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...updates },
    }));
  };

  const resetToSampleData = () => {
    const fresh = createSeedState();
    setState(fresh);
  };

  const clearAllData = () => {
    setState({
      subjects: [],
      items: [],
      reviewLogs: [],
      settings: {
        dailyMinuteGoal: 45,
        dailyCardGoal: 8,
        dailyNewItemGoal: 5,
        maximumIntervalDays: 365,
      },
    });
  };

  const importState = (imported: StudyStoreState): boolean => {
    if (
      imported &&
      Array.isArray(imported.subjects) &&
      Array.isArray(imported.items) &&
      Array.isArray(imported.reviewLogs) &&
      imported.settings
    ) {
      setState(imported);
      return true;
    }
    return false;
  };

  return {
    ...state,
    addSubject,
    updateSubject,
    deleteSubject,
    addItem,
    updateItem,
    deleteItem,
    recordReview,
    pullForwardToToday,
    updateSettings,
    resetToSampleData,
    clearAllData,
    importState,
  };
}
