export type RecallRating = 1 | 2 | 3 | 4; // 1 = Again, 2 = Hard, 3 = Good, 4 = Easy

export type StudyItemType = 'flashcard' | 'concept' | 'problem';

export type ViewTab = 'today' | 'subjects' | 'schedule' | 'insights' | 'session';

export interface Subject {
  id: string;
  name: string;
  code: string;
  examDate: string | null; // YYYY-MM-DD
  dailyNewLimit: number;
  targetMinutesPerDay: number;
  accentColor: 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
  createdAt: string;
}

export interface ItemReviewHistory {
  date: string; // YYYY-MM-DD
  rating: RecallRating;
  intervalAfter: number;
  easeAfter: number;
}

export interface StudyItem {
  id: string;
  subjectId: string;
  title: string;
  prompt: string;
  answer: string;
  notes: string;
  itemType: StudyItemType;
  estimatedMinutes: number;
  // SM-2 Spaced Repetition state
  easeFactor: number; // starts at 2.5, minimum 1.3
  interval: number; // days; 0 means new/unreviewed
  repetitions: number; // consecutive successful recalls
  lapses: number; // number of times rated "Again"
  dueDate: string; // YYYY-MM-DD
  lastReviewedDate: string | null; // YYYY-MM-DD
  history: ItemReviewHistory[];
  createdAt: string;
}

export interface ReviewLog {
  id: string;
  itemId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  rating: RecallRating;
  minutesSpent: number;
  intervalBefore: number;
  intervalAfter: number;
  timestamp: string;
}

export interface StudySettings {
  dailyMinuteGoal: number;
  dailyCardGoal: number;
  dailyNewItemGoal: number;
  maximumIntervalDays: number;
}

export interface StudyStoreState {
  subjects: Subject[];
  items: StudyItem[];
  reviewLogs: ReviewLog[];
  settings: StudySettings;
}
