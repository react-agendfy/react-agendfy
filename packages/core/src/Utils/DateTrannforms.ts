import { TZDate } from "@date-fns/tz";
import { parseISO } from "date-fns";
import type { EventProps } from "../types/types";
import { expandRecurrences } from "./recurrence";

/**
 * @deprecated Kept for backwards compatibility — use `expandRecurrences`
 * from Utils/recurrence (same behavior; adds exdate and rrule-object support).
 * The calendar context already expands recurring events for every view.
 */
export const expandRecurringEvents = <T extends EventProps>(
  events: T[],
  viewStartDate: Date,
  viewEndDate: Date,
  timezone?: string
): T[] => expandRecurrences(events, viewStartDate, viewEndDate, timezone);

// Função auxiliar para garantir que uma string de data seja um objeto Date válido

/** Whether `value` is a day without a time ("2026-12-16"). */
export const isDateOnly = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

/**
 * The start of a day without a time in the calendar's time zone. Read as an
 * instant it would be a midnight in the browser's zone (or UTC's), which may
 * be another day in the calendar.
 */
export const startOfDateOnly = (value: string, timeZone?: string): Date => {
  const [y, m, d] = value.split("-").map(Number);
  return timeZone ? new TZDate(y, m - 1, d, timeZone) : new Date(y, m - 1, d);
};

export const ensureDate = (
  dateInput: string | Date,
  timeZone?: string
): Date => {
  if (dateInput instanceof Date) {
    return timeZone ? new TZDate(dateInput, timeZone) : dateInput;
  }

  if (isDateOnly(dateInput)) return startOfDateOnly(dateInput, timeZone);

  try {
    // parseISO é mais robusto e lida com vários formatos ISO 8601
    const iso = parseISO(dateInput);
    // Not ISO 8601, but the platform may still read it.
    const parsedDate = isNaN(iso.getTime()) ? new Date(dateInput) : iso;
    return timeZone ? new TZDate(parsedDate, timeZone) : parsedDate;
  } catch (e) {
    console.error("Error converting date:", dateInput, e);
    // Retornar uma data inválida é mais seguro do que a data atual,
    // pois força o consumidor da função a tratar o erro.
    return new Date('invalid date');
  }
};
