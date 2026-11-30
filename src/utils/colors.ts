import { Subject } from '../types/study';

export const SUBJECT_COLOR_MAP: Record<
  Subject['accentColor'],
  {
    text: string;
    bgSolid: string;
    bgSoft: string;
    label: string;
  }
> = {
  blue: {
    text: 'text-blue-700',
    bgSolid: 'bg-blue-600',
    bgSoft: 'bg-blue-50',
    label: 'Cobalt',
  },
  emerald: {
    text: 'text-emerald-700',
    bgSolid: 'bg-emerald-600',
    bgSoft: 'bg-emerald-50',
    label: 'Emerald',
  },
  amber: {
    text: 'text-amber-700',
    bgSolid: 'bg-amber-600',
    bgSoft: 'bg-amber-50',
    label: 'Amber',
  },
  rose: {
    text: 'text-rose-700',
    bgSolid: 'bg-rose-600',
    bgSoft: 'bg-rose-50',
    label: 'Crimson',
  },
  violet: {
    text: 'text-violet-700',
    bgSolid: 'bg-violet-600',
    bgSoft: 'bg-violet-50',
    label: 'Violet',
  },
  slate: {
    text: 'text-slate-700',
    bgSolid: 'bg-slate-700',
    bgSoft: 'bg-slate-100',
    label: 'Slate',
  },
};
