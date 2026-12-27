import { TZDate } from "@date-fns/tz";
import { format, getISOWeek, getWeek } from "date-fns";
import type { Config, EventProps } from "../types/types";
import { getLocale } from "./locate";
import { ensureDate } from "./DateTrannforms";
import { resolveWeekStartsOn } from "./calendarRange";

/*
 * Display options shared by every view (FullCalendar names, same defaults
 * as before they existed — so existing configs render unchanged).
 */

type DisplayConfig = Partial<
  Pick<
    Config,
    | "eventTimeFormat"
    | "displayEventEnd"
    | "all_day"
    | "slotLabelFormat"
    | "slotLabelInterval"
    | "slotDuration"
    | "dayMaxEvents"
    | "weekNumberCalculation"
    | "weekStartsOn"
    | "lang"
    | "timeZone"
  >
>;

export const DEFAULT_TIME_FORMAT = "HH:mm";
export const DEFAULT_DAY_MAX_EVENTS = 3;

/** Formats an instant with a date-fns pattern in the calendar time zone and language. */
export const formatIn = (date: Date | string, pattern: string, config?: DisplayConfig) => {
  const value = ensureDate(date, config?.timeZone);
  const zoned = config?.timeZone ? new TZDate(value, config.timeZone) : value;
  try {
    return format(zoned, pattern, { locale: getLocale(config?.lang) });
  } catch {
    // An invalid user pattern must not break rendering.
    return format(zoned, DEFAULT_TIME_FORMAT);
  }
};

/** Event start/end time, e.g. "14:00" or "2:00 PM" (`eventTimeFormat`). */
export const formatEventTime = (date: Date | string, config?: DisplayConfig) =>
  formatIn(date, config?.eventTimeFormat || DEFAULT_TIME_FORMAT, config);

/** Time-grid label (`slotLabelFormat`). */
export const formatSlotLabel = (date: Date | string, config?: DisplayConfig) =>
  formatIn(date, config?.slotLabelFormat || DEFAULT_TIME_FORMAT, config);

/**
 * Whether the grid label at `minutesFromStart` is shown: every
 * `slotLabelInterval` minutes (default: every slot).
 */
export const showsSlotLabel = (minutesFromStart: number, config?: DisplayConfig) => {
  const interval = Number(config?.slotLabelInterval);
  if (!interval || interval <= 0) return true;
  return minutesFromStart % interval === 0;
};

/**
 * How many of `total` chips fit in `box` (`dayMaxEvents: "fit"`), leaving
 * room for a "+N" link of `moreHeight` under them when some are hidden.
 * Chips are `chipHeight` tall with the box's row gap between them. Null
 * when the box has not been laid out (SSR, jsdom, hidden calendar).
 */
export const fitEventCount = (
  total: number,
  available: number,
  chipHeight: number,
  gap: number,
  moreHeight: number
): number | null => {
  if (available <= 0 || chipHeight <= 0) return null;
  if (total * chipHeight + Math.max(0, total - 1) * gap <= available) return total;
  const room = available + gap - (moreHeight > 0 ? moreHeight + gap : 0);
  return Math.max(0, Math.min(total, Math.floor(room / (chipHeight + gap))));
};

/** `dayMaxEvents` → number of chips shown per month cell (Infinity = no limit). */
export const resolveDayMaxEvents = (config?: DisplayConfig): number => {
  const value = config?.dayMaxEvents;
  if (value === false) return Infinity;
  // "fit" is measured per cell (CalendarDay); this is the count before measuring.
  if (value === "fit") return DEFAULT_DAY_MAX_EVENTS;
  if (value === true || value === undefined || value === null) return DEFAULT_DAY_MAX_EVENTS;
  return value > 0 ? Math.floor(value) : DEFAULT_DAY_MAX_EVENTS;
};

/** Week number of `date` (`weekNumberCalculation`: "local" follows weekStartsOn, or "ISO"). */
export const weekNumberOf = (date: Date, config?: DisplayConfig): number => {
  if (config?.weekNumberCalculation === "ISO") return getISOWeek(date);
  const locale = getLocale(config?.lang);
  return getWeek(date, {
    weekStartsOn: resolveWeekStartsOn(config),
    firstWeekContainsDate: locale.options?.firstWeekContainsDate ?? 1,
  });
};

/**
 * The time of an event as every view, tooltip and accessible name writes it:
 * "10:00 - 11:00", or "10:00" with `displayEventEnd: false`. Only the text:
 * the end still gives the event its length.
 */
export const formatEventTimeText = (event: EventProps, config?: DisplayConfig): string => {
  const start = formatEventTime(event.start, config);
  return config?.displayEventEnd === false || !event.end ? start : `${start} - ${formatEventTime(event.end, config)}`;
};

/** The same, or the words for a whole day. `allDay`: what the view decided, when it goes by more than the event's own field. */
export const eventTimeLabel = (
  event: EventProps,
  config?: DisplayConfig,
  allDay = !!(event.allDay || event.isAllDay)
): string => (allDay ? config?.all_day || "All day" : formatEventTimeText(event, config));

/** Accessible name of an event: "Title, 10:00 - 11:00". */
export const eventAriaLabel = (event: EventProps, config?: DisplayConfig, allDay?: boolean) =>
  `${event.title}, ${eventTimeLabel(event, config, allDay)}`;
