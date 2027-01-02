import type { TFile } from 'obsidian';

export const offsets = [0, 1, 2, 4, 7, 15, 30, 90, 180] as const;
export const steps = offsets.map((_, index) => '复习' + (index + 1));
export type Properties = Record<string, unknown>;

// Day numbers represent calendar dates. Local clocks can skip or repeat an hour.
const dayMs = 86_400_000;

export function today(now = new Date()): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / dayMs;
}

export function dateOf(day: number): Date {
  return new Date(day * dayMs);
}

export function dateKey(day: number): string {
  return dateOf(day).toISOString().split('T')[0];
}

export function parseDay(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime() / dayMs;
}

export function monthStart(day: number, delta = 0): number {
  const date = dateOf(day);
  return date.setUTCMonth(date.getUTCMonth() + delta, 1) / dayMs;
}

export interface ReviewNote {
  file: TFile;
  subject: string;
  learned: number;
  done: boolean[];
  index: number;
  due: number | null;
}

export type Task = ReviewNote & { due: number };

export function readPlan(file: TFile, fm?: Properties): ReviewNote | null {
  const learned = parseDay(fm?.学习日期);
  if (!fm || learned === null) return null;
  const subject = typeof fm.学科 === 'string' ? fm.学科.trim() : '';
  const done = steps.map(key => fm[key] === true);
  const index = done.indexOf(false);
  const due = index === -1 ? null : learned + offsets[index];
  return { file, subject, learned, done, index, due };
}

export function isDue(note: ReviewNote, day: number): note is Task {
  return note.due !== null && note.due <= day;
}

export function status(note: ReviewNote, day: number): string {
  if (note.due === null) return '已毕业';
  const gap = note.due - day;
  if (gap < 0) return '逾期 ' + -gap + ' 天';
  return gap === 0 ? '今天到期' : gap + ' 天后';
}

export function compareNotes(a: ReviewNote, b: ReviewNote): number {
  return (a.due ?? Infinity) - (b.due ?? Infinity) || a.file.basename.localeCompare(b.file.basename, 'zh-CN');
}

export interface Occurrence {
  note: ReviewNote;
  index: number;
}

export interface DayEvents {
  pending: Occurrence[];
  done: Occurrence[];
}

// Count every scheduled step, including the history of graduated notes.
export function eventsBetween(notes: ReviewNote[], start: number, length: number): DayEvents[] {
  const days = Array.from({ length }, (): DayEvents => ({ pending: [], done: [] }));
  for (const note of notes) {
    offsets.forEach((offset, index) => {
      const day = days[note.learned + offset - start];
      if (day) day[note.done[index] ? 'done' : 'pending'].push({ note, index });
    });
  }
  return days;
}
