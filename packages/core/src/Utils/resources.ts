import type { EventProps, Resource } from "../types/types";
import { isDateOnly, startOfDateOnly } from "./DateTrannforms";

/*
 * One way to read an event's resources. The model is `resourceIds` (or
 * `resourceId`); legacy `resources` objects on events still work. For
 * display (icons, tooltips) and the resource filter, normalizeEvents
 * resolves the ids against the calendar's `resources` prop into
 * `event.resources`, marked as derived so they never reach the host.
 */

/** Placeholder for events without resources (kept for older readers of `event.resources`). */
export const defaultResource = {
  id: "default",
  name: "Geral",
};

/** Marks `event.resources` as computed by the calendar, not given by the host. */
export const DERIVED_RESOURCES = "__derivedResources";

/**
 * The dates as the host wrote them, when they had no time (see `withInstants`).
 * A symbol: spreads keep it, and exports and JSON do not show it.
 */
const WRITTEN_DATES: unique symbol = Symbol("writtenDates");
interface WrittenDates {
  written: Pick<EventProps, "start" | "end">;
  read: Pick<EventProps, "start" | "end">;
}

/**
 * An event with dates without a time, with the instants those days begin at
 * in the calendar's time zone: from here on every view, rule and drag reads
 * the same day, wherever the browser is.
 */
const withInstants = (event: EventProps, timeZone?: string): EventProps => {
  if (!isDateOnly(event.start) && !isDateOnly(event.end)) return event;
  const read = (value: EventProps["start"]) => {
    if (!isDateOnly(value)) return value;
    const time = startOfDateOnly(value, timeZone).getTime();
    return isNaN(time) ? value : new Date(time).toISOString();
  };
  const dates = { start: read(event.start), end: read(event.end) };
  return {
    ...event,
    ...dates,
    [WRITTEN_DATES]: { written: { start: event.start, end: event.end }, read: dates },
  } as EventProps;
};

/** The event with its dates as the host wrote them, unless they changed since. */
export const withWrittenDates = (event: EventProps): EventProps => {
  const marked = event as EventProps & { [WRITTEN_DATES]?: WrittenDates };
  const dates = marked[WRITTEN_DATES];
  if (!dates) return event;
  const { [WRITTEN_DATES]: _dates, ...rest } = marked;
  const same = !event.isRecurrenceInstance && event.start === dates.read.start && event.end === dates.read.end;
  return { ...rest, ...(same ? dates.written : {}) } as EventProps;
};

const isReal = (r: unknown): r is Resource => !!r && r !== defaultResource && (r as Resource).id !== "default";

/** The event's resource ids: `resourceIds`, else `resourceId`, else legacy `resources` objects. */
export const eventResourceIds = (event: EventProps): string[] => {
  if (Array.isArray(event.resourceIds)) return event.resourceIds.map(String);
  if (event.resourceId !== undefined && event.resourceId !== null) return [String(event.resourceId)];
  if (Array.isArray(event.resources) && !event[DERIVED_RESOURCES]) {
    return event.resources.filter(isReal).map((r: Resource) => String(r.id));
  }
  return [];
};

/** Whether the event carries its own (legacy) `resources` objects. */
export const usesLegacyResources = (event: EventProps): boolean =>
  !event[DERIVED_RESOURCES] &&
  event.resourceIds === undefined &&
  (event.resourceId === undefined || event.resourceId === null) &&
  Array.isArray(event.resources) &&
  event.resources.some(isReal);

/**
 * Events ready for the views: `resources` holds the resource objects to show
 * (resolved from the ids, or the legacy objects), or the placeholder. Dates
 * without a time become the start of that day in `timeZone`.
 */
export function normalizeEvents(events: EventProps[], all: Resource[] = [], timeZone?: string): EventProps[] {
  return events.map((given) => {
    const event = withInstants(given, timeZone);
    if (event[DERIVED_RESOURCES] || usesLegacyResources(event)) return event;
    const ids = eventResourceIds(event);
    const resolved = ids.map((id) => all.find((r) => String(r.id) === id) ?? { id });
    return {
      ...event,
      resources: resolved.length ? resolved : [defaultResource],
      [DERIVED_RESOURCES]: true,
    };
  });
}

/** The event as the host gave it: without what the calendar derived from it. */
export const toPublicEvent = (internal: EventProps): EventProps => {
  const event = withWrittenDates(internal);
  if (!event[DERIVED_RESOURCES]) return event;
  const { [DERIVED_RESOURCES]: _flag, resources: _derived, ...rest } = event;
  return rest as EventProps;
};
