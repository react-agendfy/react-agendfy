import type React from "react";
import { TZDate } from "@date-fns/tz";
import { CalendarPlugin } from "./plugins";
import type { EmailAdapter, NotificationServiceConfig } from "./notification";

/** All view identifiers the calendar can render. */
export type CalendarView = "month" | "week" | "day" | "list" | "agenda" | "resourceDay" | "resourceWeek";

/** Text direction accepted by the calendar root. "auto" derives from the language. */
export type CalendarDirection = "ltr" | "rtl" | "auto";

/**
 * Narrow escape hatch for locale dictionaries: translation bundles may carry
 * additional string entries keyed dynamically. Values are always strings.
 *
 * Known user-facing message keys are enumerated below (all optional — the
 * built-in catalog in `src/i18n/` supplies defaults per `config.lang`, and
 * explicit config keys always override the catalog).
 */
export interface LocaleStrings {
  [key: string]: string | undefined;
  today?: string;
  monthView?: string;
  weekView?: string;
  dayView?: string;
  listView?: string;
  agenda?: string;
  all_day?: string;
  clear_filter?: string;
  filter_resources?: string;
  calendar_export?: string;
  loading?: string;
  export_error?: string;
  back?: string;
  next?: string;
  go_to_today?: string;
  /** Shown when the requested view has no registered component. */
  /** Read out when the view or the period changes: {view}, {date}. */
  current_view?: string;
  unsupported_view?: string;
  /** Empty state for the list view. */
  no_events?: string;
  /** Empty state for the agenda view. Template vars: {days}. */
  agenda_no_events?: string;
  /** Fallback label for events without a title. */
  untitled_event?: string;
  /** Tooltip label for a multi-day event's start time. */
  tooltip_start?: string;
  /** Tooltip label for a multi-day event's end time. */
  tooltip_end?: string;
  /** Week view error for invalid slot configuration. Template vars: {duration}. */
  invalid_slot_duration?: string;
  /** Month-view overflow badge label. Template vars: {count}. */
  hidden_events?: string;
  /** Prefix of week numbers (e.g. "W" → "W42", "S" → "S42"). */
  week_number_label?: string;
  /** Month-view "+N more" link. Template vars: {count}. */
  more_events?: string;
  /** Read out by screen readers on an event that can be dragged. */
  drag_instructions?: string;
  /** Read out while dragging: {title}, {date}. */
  drag_picked_up?: string;
  drag_moved?: string;
  drag_refused?: string;
  drag_outside?: string;
  drag_dropped?: string;
  drag_stayed?: string;
  /** Close button label (day popover). */
  close?: string;
  /** Browser notification title for an upcoming event. */
  notification_title?: string;
  /** Toast title for event reminders. */
  alert_title?: string;
  /** Reminder body. Template vars: {title}, {time}. */
  event_starts_at?: string;
  /** Reminder email subject. Template vars: {title}. */
  email_alert_subject?: string;
  /** Reminder email body. Template vars: {title}, {time}. */
  email_alert_body?: string;
  /** Announced when a data-source plugin fails. Template vars: {source}, {message}. */
  data_source_error?: string;
}

/** Weekday index: 0 = Sunday … 6 = Saturday (JavaScript `Date.getDay()`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Navigable/interactive date window. Both bounds are optional; `end` is
 * EXCLUSIVE (FullCalendar semantics). "YYYY-MM-DD" strings are read as days
 * in the calendar time zone.
 */
export interface ValidRange {
  start?: string | Date;
  end?: string | Date;
}

/**
 * FullCalendar-style recurrence object (rrule.js option names). Weekday
 * strings are "mo".."su"; numeric weekdays follow rrule.js (0 = Monday).
 */
export interface RecurrenceObject {
  freq: "yearly" | "monthly" | "weekly" | "daily" | "hourly" | "minutely" | "secondly" | number;
  interval?: number;
  count?: number;
  until?: string | Date;
  dtstart?: string | Date;
  byweekday?: string | number | (string | number)[];
  bymonthday?: number | number[];
  bymonth?: number | number[];
  bysetpos?: number | number[];
  wkst?: string | number;
}

/** An RRULE string (optionally multi-line with DTSTART/EXDATE) or an object. */
export type RecurrenceInput = string | RecurrenceObject;

export interface Config {
  timeZone: string;
  /**
   * First day of the week (0 = Sunday). Defaults to the locale's convention
   * for `lang` (Monday for pt/es/fr…, Sunday for en-US).
   */
  weekStartsOn?: Weekday;
  /** Weekdays never rendered in week/month/list/agenda views (0 = Sunday). */
  hiddenDays?: number[];
  /** `false` hides Saturday and Sunday (merged with `hiddenDays`). Default true. */
  weekends?: boolean;
  /** Days outside this range are disabled and navigation is clamped to it. */
  validRange?: ValidRange;
  /**
   * date-fns pattern for event times (e.g. "HH:mm", "h:mm a"). Default
   * "HH:mm". Used by every view and by `EventContentArg.timeText`.
   */
  eventTimeFormat?: string;
  /** Minutes between time labels in week/day grids. Default: slotDuration. */
  slotLabelInterval?: number;
  /** Show week numbers (month rows, week view corner). Default false. */
  weekNumbers?: boolean;
  /** "local" follows weekStartsOn; "ISO" is ISO-8601 (Monday, week 1 has Jan 4). Default "local". */
  weekNumberCalculation?: "local" | "ISO";
  /**
   * Max events per month cell before the "+N" link (which opens a popover
   * with the day's events). `true` = 3, `false` = no limit. Default 3.
   * `"fit"` shows as many as fit in the cell (FullCalendar's `true`): the
   * month rows share the calendar's height, so give it one (e.g. a parent
   * with a fixed height); without one each row keeps
   * `--agendfy-month-cell-min-height`.
   */
  dayMaxEvents?: number | boolean | "fit";
  /**
   * Where a month cell shows its "+N" link: next to the day number
   * ("header") or under the visible events ("bottom", as FullCalendar).
   * Default "header".
   */
  moreLinkPosition?: "header" | "bottom";
  /**
   * Show the end time of events ("09:00 - 09:30"); false
   * gives the start only ("09:00") in every view, tooltip, accessible name and
   * `timeText`. The event keeps its length. Default true.
   */
  displayEventEnd?: boolean;
  /** Month view always renders 6 rows. Default false (only the weeks of the month). */
  fixedWeekCount?: boolean;
  /** Span of the list view. Default "month". */
  listRange?: "day" | "week" | "month";
  /** Show the all-day row in the week view. Default true. */
  allDaySlot?: boolean;
  /**
   * resourceWeek: group columns by date, then resource. Default false
   * (by resource, then date), like FullCalendar.
   */
  datesAboveResources?: boolean;
  /** Minimum width of a resource-view column, px (they stretch to fill). Default 120. */
  resourceColumnMinWidth?: number;
  /** Show the current-time line. Default true. */
  nowIndicator?: boolean;
  /**
   * Height of one time-grid slot (one `slotDuration`) in px, in the week and
   * day views. Drives event positions, the now line and the grid lines, and
   * is mirrored to the `--agendfy-slot-height` CSS variable. Default 40.
   */
  slotHeight?: number;
  /**
   * View buttons shown in the header, in order (built-in or custom view
   * names). A `{ label, views }` group is one button that opens a menu of
   * its views. Default: every built-in view, then the custom views.
   */
  headerViews?: (string | HeaderViewGroup)[];
  /** `false` hides the header (toolbar). Default true. */
  showHeader?: boolean;
  /**
   * Events can be dragged and resized. Default true (agendfy); FullCalendar's
   * default is false. `eventStartEditable` / `eventDurationEditable`
   * override it for dragging / resizing.
   */
  editable?: boolean;
  eventStartEditable?: boolean;
  eventDurationEditable?: boolean;
  /** Date ranges can be selected by dragging over the grid. Default true. */
  selectable?: boolean;
  /**
   * Last word on whether a drag or resize is allowed (FullCalendar's
   * `eventAllow`). Runs after `eventOverlap` and `eventConstraint`.
   */
  eventAllow?: (change: EventChange) => boolean;
  /**
   * Whether events may overlap. `false` rejects a move/resize that
   * intersects another event; a function decides per pair. An event's own
   * `overlap` field wins. Events on disjoint resources never overlap.
   * Default true.
   */
  eventOverlap?: EventOverlapRule;
  /**
   * Where events may be dropped: `"businessHours"`, a date range, or a list
   * of weekly intervals. An event's own `constraint` field wins.
   */
  eventConstraint?: EventConstraintRule;
  /** Whether a dragged date-range selection is allowed (FullCalendar's `selectAllow`). */
  selectAllow?: (selection: DateRangeSelection) => boolean;
  /** Max undo steps kept (`api.undo()`, Ctrl/⌘+Z). `0` disables history. Default 100. */
  historyLimit?: number;
  /** Ctrl/⌘+Z, Ctrl/⌘+Shift+Z and Ctrl+Y undo/redo while focus is inside the calendar. Default true. */
  undoShortcuts?: boolean;
  defaultView: CalendarView;
  slotDuration: number;
  slotLabelFormat: string;
  slotMin: string;
  slotMax: string;
  lang: string;
  today: string;
  monthView: string;
  weekView: string;
  dayView: string;
  listView: string;
  /** Label of the resourceDay view. */
  resourceDayView?: string;
  /** Label of the resourceWeek view. */
  resourceWeekView?: string;
  agenda: string;
  all_day: string;
  filter_resources: string;
  clear_filter?: string;
  businessHours: {
    enabled: boolean;
    intervals: {
      daysOfWeek: number[];
      startTime: string;
      endTime: string;
    }[];
  };
  alerts?: {
    enabled: boolean;
    thresholdMinutes: number;
  };
  emailAdapter?: EmailAdapter | null;
  emailConfig?: NotificationServiceConfig["emailConfig"];
  export?: boolean;
  calendar_export: string;
  /** Announced while data-source plugins are fetching events. */
  loading?: string;
  /** Message prefix used when an export fails or has no matching plugin. */
  export_error?: string;
  /** Accessible label for the "previous" navigation button. */
  back?: string;
  /** Accessible label for the "next" navigation button. */
  next?: string;
  /** Accessible label for the "today" navigation button. */
  go_to_today?: string;
  /** Shown when the requested view has no registered component. */
  /** Read out when the view or the period changes: {view}, {date}. */
  current_view?: string;
  unsupported_view?: string;
  /** Empty state for the list view. */
  no_events?: string;
  /** Empty state for the agenda view. Template vars: {days}. */
  agenda_no_events?: string;
  /** Fallback label for events without a title. */
  untitled_event?: string;
  /** Tooltip label for a multi-day event's start time. */
  tooltip_start?: string;
  /** Tooltip label for a multi-day event's end time. */
  tooltip_end?: string;
  /** Week view error for invalid slot configuration. Template vars: {duration}. */
  invalid_slot_duration?: string;
  /** Month-view overflow badge label. Template vars: {count}. */
  hidden_events?: string;
  /** Prefix of week numbers (e.g. "W" → "W42", "S" → "S42"). */
  week_number_label?: string;
  /** Month-view "+N more" link. Template vars: {count}. */
  more_events?: string;
  /** Read out by screen readers on an event that can be dragged. */
  drag_instructions?: string;
  /** Read out while dragging: {title}, {date}. */
  drag_picked_up?: string;
  drag_moved?: string;
  drag_refused?: string;
  drag_outside?: string;
  drag_dropped?: string;
  drag_stayed?: string;
  /** Close button label (day popover). */
  close?: string;
  /** Browser notification title for an upcoming event. */
  notification_title?: string;
  /** Toast title for event reminders. */
  alert_title?: string;
  /** Reminder body. Template vars: {title}, {time}. */
  event_starts_at?: string;
  /** Reminder email subject. Template vars: {title}. */
  email_alert_subject?: string;
  /** Reminder email body. Template vars: {title}, {time}. */
  email_alert_body?: string;
  /** Announced when a data-source plugin fails. Template vars: {source}, {message}. */
  data_source_error?: string;
}

/** Alias kept for helpers that reference the config under an older name. */
export type CalendarConfig = Config;

/** Locale-only subset used by locale helpers. */
export interface LocaleConfig {
  today: string;
  monthView: string;
  weekView: string;
  dayView: string;
}
export interface WeekProps  {
  events:EventProps[],
  onEventUpdate?: (event: EventProps) => void;
  /** An item dragged in from outside the calendar was dropped (ExternalDraggable). */
  onEventReceive?: (event: EventProps, data?: unknown) => void;
  onEventClick?: (event: EventProps) => void;
  onDayClick?: (day: Date) => void;
  onSlotClick?: (slotTime: Date) => void;
  onEventResize?: (event: EventProps) => void;
  onDateRangeSelect?: (selection: EventProps | DateRangeSelection) => void;
  currentDate: TZDate,
  slotMin: string,
  slotMax: string,
  config: Config,
  interactionPlugin?: CalendarPlugin[];
  eventRenderingPlugins?: CalendarPlugin[];
}

export interface CalendarDayProps {
  day: TZDate | Date | null;
  events?: EventProps[];
  onDayClick?: (day: Date) => void;
  onEventClick?: (event: EventProps) => void;
  /** Resize lifecycle callback: "start" marks resize begin, "stop" delivers the resized event. */
  onEventResize?: (status: "start" | "stop", event?: EventProps) => void;
  onMouseDown?: (day: Date) => void;
  onMouseMove?: (day: Date) => void;
  isSelected?: boolean;
  monthDate?: TZDate | Date;
  isDroppable?: boolean;
  isDropTarget?: boolean;
  /** Rendered days of this cell's week row (hidden weekdays excluded). */
  rowDays?: Date[];
  /** Day outside validRange: no click, selection or drop. */
  isDisabled?: boolean;
  /** Week number shown in the row's first cell (`weekNumbers`). */
  weekNumber?: number;
  /** Events can be dragged (the view has a move handler). Default true. */
  canDrag?: boolean;
  config: Config;
  /** Roving-tabindex navigation props supplied by useGridNavigation. */
  navProps?: import("../hooks/useGridNavigation").GridCellNavProps;
}
export interface BaseEventProps {
  event: EventProps;
  onEventClick?: (event: EventProps) => void;
  onEventUpdate?: (event: EventProps) => void;
  onEventResize?: (event: EventProps) => void;
  positionStyle?: PositionStyle;
  isPreview?: boolean;
  isMultiDay?: boolean;
  isStart?: boolean;
  isEnd?: boolean;
  config?: Config;
  dayDate?: any;
  isDraggable?: boolean;
  customClassName?: string;
  parsedSlotMax?: number;
  /**
   * The event element is the focus/keyboard target (role, tabindex, keys).
   * False when a wrapper owns focus (week view: the draggable wrapper).
   * Default true.
   */
  focusable?: boolean;
}

export interface PositionStyle {
  top?: string | number;
  height?: string | number;
  [key: string]: any;
}

export type TimeSlotData = {
  [key: string]: number[];
};

export interface EventPositionStyle {
  left: string;
  width: string;
  top: string;
  marginLeft: string;
}

export interface MonthViewProps {
  events?: EventProps[];
  resources?: Resource[];
  currentDate?: TZDate;
  onEventUpdate?: (updatedEvent: EventProps) => void;
  onEventResize?: (updatedEvent: EventProps) => void;
  /** An item dragged in from outside the calendar was dropped (ExternalDraggable). */
  onEventReceive?: (event: EventProps, data?: unknown) => void;
  onDateRangeSelect?: (range: EventProps | DateRangeSelection) => void;
  onDayClick?: (day: Date) => void;
  onEventClick?: (event: EventProps) => void;
  config: Config;
  showResourceView?: boolean;
}

export interface EventProps {
  id: string;
  title: string;
  start: Date | string;
  end: Date | string;
  allDay?: boolean;
  color?: string;
  resourceId?: string | number;
  resourceIds?: (string | number)[];
  /** Recurrence rule; `start`/`end` give the first occurrence and its duration. */
  recurrence?: RecurrenceInput;
  /** FullCalendar alias of `recurrence`. */
  rrule?: RecurrenceInput;
  /** Excluded occurrences: "YYYY-MM-DD" (whole day) or date-times. */
  exdate?: string | Date | (string | Date)[];
  [key: string]: any;
}

/** Views that render events (built-in names, or a custom view's name). */
export type EventContentView = CalendarView | (string & {});

/** Argument for `eventContent` and event-rendering plugin components. */
export interface EventContentArg {
  event: EventProps;
  view: EventContentView;
  /** Pre-formatted "HH:mm - HH:mm" for the event. */
  timeText: string;
  /** For multi-day pieces: whether this piece holds the event's start/end. */
  isStart: boolean;
  isEnd: boolean;
}

/**
 * Custom event body. Return `null`/`undefined` to keep the default content.
 * Only the INNER content is replaced — positioning, drag and resize stay.
 */
export type EventContentRenderer = (arg: EventContentArg) => React.ReactNode;

/** What a class-name callback may return. Falsy / empty entries are ignored. */
export type ClassNamesInput = string | (string | false | null | undefined)[] | false | null | undefined;

/** Argument for `eventClassNames`. */
export interface EventClassNamesArg {
  event: EventProps;
  view: EventContentView;
}

/**
 * Extra class names for every event element (week/day blocks, month chips,
 * week all-day chips, list/agenda rows, the drag preview).
 */
export type EventClassNamesGenerator = (arg: EventClassNamesArg) => ClassNamesInput;

/** Argument for `dayCellClassNames`. */
export interface DayCellClassNamesArg {
  date: Date;
  view: EventContentView;
  isToday: boolean;
  /** Outside `validRange`. */
  isDisabled: boolean;
  /** Month view: the day belongs to the previous/next month. */
  isOtherMonth?: boolean;
}

/** Extra class names for month cells and week/day columns. */
export type DayCellClassNamesGenerator = (arg: DayCellClassNamesArg) => ClassNamesInput;

export interface Resource {
  id: string | number;
  title?: string;
  name?: string;
  type?: string;
  children?: Resource[];
  /**
   * The resource's own working hours (a doctor's shift, a room's opening
   * hours). Shaded in the resource views, and `eventConstraint:
   * "businessHours"` keeps its events inside them. Default: the calendar's.
   */
  businessHours?: WeeklyInterval[];
  [key: string]: any;
}

/** Visible range reported by `onDatesSet` (`end` exclusive). */
export interface DatesSetInfo {
  start: Date;
  end: Date;
  view: string;
  /** The navigated date (inside the range). */
  date: Date;
}

/** Imperative API exposed through `apiRef`. */
export interface CalendarApi {
  getDate(): Date;
  gotoDate(date: Date | string): void;
  next(): void;
  prev(): void;
  today(): void;
  changeView(view: string, date?: Date | string): void;
  /** Active view and its visible range (`activeEnd` exclusive). */
  getView(): { type: string; activeStart: Date; activeEnd: Date };
  /** Re-runs the data-source plugins. */
  refetchEvents(): void;
  /** Reverts the last accepted move/resize through the same callbacks. */
  undo(): void;
  /** Re-applies the last undone change. */
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  /**
   * Checks a change against the rules (eventOverlap, eventConstraint,
   * eventAllow, middleware) without applying it — e.g. an event created or
   * edited in your own form: `{ kind: "receive", event }` for a new one,
   * `{ kind: "move", event, before }` for an edit.
   */
  validate(change: Omit<EventChange, "source">): ChangeVerdict;
}

/** What produced a change: the user (drag, resize, keyboard) or undo/redo. */
export type ChangeSource = "user" | "history";

/**
 * A move, a resize, or an item received from outside the calendar
 * (`ExternalDraggable`), as it flows through validation, callbacks and
 * history.
 */
export interface EventChange {
  kind: "move" | "resize" | "receive";
  /** The event with its new times/resources (for "receive": the new event). */
  event: EventProps;
  /** The event before the change (undefined for "receive", or when it could not be found). */
  before?: EventProps;
  source: ChangeSource;
  /** "receive": the `data` of the ExternalDraggable. */
  data?: unknown;
  /**
   * Other events this change moves with it (e.g. successor tasks a Gantt
   * pushes), from the middleware plugins' `cascade`. Validated, applied,
   * called back and undone together with the change.
   */
  related?: { event: EventProps; before?: EventProps }[];
  /**
   * Fields other than the schedule this change sets (e.g. a task's
   * `progress`, from `useCalendarView().updateEvent`): undo restores them too.
   */
  fields?: string[];
}

/** Why a change was refused. Built-in reasons: "overlap", "constraint", "not-allowed". */
export interface ChangeRejection {
  ok: false;
  reason: string;
  message?: string;
  /** For "overlap": the events the change would collide with. */
  conflicts?: EventProps[];
}

export type ChangeVerdict = true | ChangeRejection;

export interface ChangeRejectedInfo {
  change: EventChange;
  reason: string;
  message?: string;
  conflicts?: EventProps[];
}

/** `false` forbids overlaps; a function decides for each (still, moving) pair. */
export type EventOverlapRule = boolean | ((stillEvent: EventProps, movingEvent: EventProps) => boolean);

/** A weekly interval, same shape as a `businessHours` interval. */
export interface WeeklyInterval {
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
}

/**
 * `"businessHours"` — inside one business-hours interval (all-day events are
 * not constrained); a range — inside [start, end); intervals — inside one of
 * them.
 */
export type EventConstraintRule = "businessHours" | ValidRange | WeeklyInterval[];

/** Selection emitted when a user drags across a date range. */
export interface DateRangeSelection {
  start: string;
  end: string;
  isMultiDay: boolean;
}

export interface CalendarProps {
  events: EventProps[];
  resources?: Resource[];
  plugins?: CalendarPlugin[];
  /** Partial config; unspecified keys fall back to the built-in defaults. */
  config?: Partial<Config>;
  /**
   * Text direction of the calendar root. Defaults to "auto": derived from the
   * resolved language (ar/he/fa/ur → "rtl", anything else → "ltr").
   */
  direction?: CalendarDirection;
  theme?: string;
  filteredResources?: string[];
  emailAdapter?: EmailAdapter;
  emailConfig?: NotificationServiceConfig["emailConfig"];
  /** Date shown initially; later changes move the calendar to the new date. */
  currentDate?: Date;
  /**
   * Called after a drag. Return a Promise that rejects to revert the move
   * (like FullCalendar's `info.revert()`); a void return keeps it.
   */
  onEventUpdate?: (event: EventProps) => void | Promise<unknown>;
  /** Called after a resize. A rejected Promise reverts it. */
  onEventResize?: (event: EventProps) => void | Promise<unknown>;
  onEventClick?: (event: EventProps) => void;
  onDayClick?: (day: Date) => void;
  /** A time slot was clicked; `info.resourceId` in the resource views. */
  onSlotClick?: (slotTime: Date, info?: { resourceId?: string | number }) => void;
  onDateRangeSelect?: (selection: EventProps | DateRangeSelection) => void;
  /**
   * Called when a move/resize is refused by `eventOverlap`,
   * `eventConstraint`, `eventAllow` or a middleware plugin. Nothing is
   * applied and `onEventUpdate`/`onEventResize` are not called.
   */
  onChangeRejected?: (info: ChangeRejectedInfo) => void;
  /**
   * An `ExternalDraggable` was dropped on the calendar (inside an
   * `AgendfyDndProvider`). `event` is the new event — add it to `events`.
   * The rules apply, and a rejected Promise removes it again. Without this
   * prop the calendar accepts no external drops.
   */
  onEventReceive?: (event: EventProps, data?: unknown) => void | Promise<unknown>;
  /** Called with the displayed date on mount and after every navigation. */
  onDateChange?: (date: Date) => void;
  /**
   * Called on mount and whenever the visible range changes (navigation or
   * view switch) — FullCalendar's `datesSet`. `end` is exclusive.
   */
  onDatesSet?: (info: DatesSetInfo) => void;
  /** Called when the active view changes (header buttons or the API). */
  onViewChange?: (view: string) => void;
  /** Imperative control, like FullCalendar's `getApi()`. */
  apiRef?: React.Ref<CalendarApi>;
  /** Custom event body for every view (takes precedence over plugins). */
  eventContent?: EventContentRenderer;
  /** Extra class names for every event element, in every view. */
  eventClassNames?: EventClassNamesGenerator;
  /** Extra class names for month day cells and week/day columns. */
  dayCellClassNames?: DayCellClassNamesGenerator;
  /** Extra class name(s) for the calendar root (`.agendfy`). */
  className?: string;
}

export interface TimeSlotProps {
  /** Shade the slot as outside business hours. */
  isNonBusiness?: boolean;
  index: number;
  slotEvents: EventProps[];
  onEventUpdate?: (event: EventProps) => void;
  onSlotClick?: (event: Date) => void;
  onEventClick?: (event: EventProps) => void;
  onEventResize?: (event: EventProps) => void;
  parsedSlotMax: number;
  dayDate: any;
  slotMin: number;
  config?: Config;
  isDraggable?: boolean;
  /** Slot falls inside a business-hours interval (shaded like the week view). */
  isBusinessHour?: boolean;
  /** Day outside validRange: no click or drop. */
  isDisabled?: boolean;
  /** Column placement for the whole day (see computeDayLayout). */
  dayLayout?: Map<string, import("../Utils/positionedEventsHelper").DayLayoutSlot>;
}
export interface DayColumnProps {
  dayDate: any;
  events: EventProps[];
  /** Returns the events for a slot, keyed by the slot's ISO timestamp. */
  getEventsForDay: (slotKey: string) => EventProps[];
  timeSlots: number[];
  onEventUpdate?: (event: EventProps) => void;
  onEventClick?: (event: EventProps) => void;
  onSlotClick?: (slotTime: Date) => void;
  onEventResize?: (event: EventProps) => void;
  /** Day outside validRange: rendered inert. */
  isDisabled?: boolean;
    onSelectionMouseDown?: (date: Date) => void;
    onSelectionMouseMove: (date: Date) => void;
    isSlotSelected: (date: Date) => boolean;
  parsedSlotMin: number;
  parsedSlotMax: number;
  redLineOffset: number;
  config?: Config;
  isDraggable: boolean;
}

export interface DayViewProps {
  events: EventProps[];
  currentDate: TZDate;
  config: Config;
  onEventUpdate?: (event: EventProps) => void;
  /** An item dragged in from outside the calendar was dropped (ExternalDraggable). */
  onEventReceive?: (event: EventProps, data?: unknown) => void;
  onEventClick?: (event: EventProps) => void;
  onSlotClick?: (slotTime: Date) => void;
  onEventResize?: (event: EventProps) => void;
}

export interface ListViewProps {
  events: EventProps[];
  currentDate?: TZDate | Date;
  config?: Config;
  onEventClick?: (event: EventProps) => void;
  onEventUpdate?: (event: EventProps) => void;
}

export interface ListEventProps {
  event: EventProps;
  currentDate?: TZDate | Date;
  config?: Config;
  onEventClick?: (event: EventProps) => void;
}

export interface ExportOption {
  formatName: string;
  label: string;
}

/** A group of views in the header: one button with a menu. */
export interface HeaderViewGroup {
  label: string;
  views: string[];
}

/** A view button, or a group of them, as the header shows it. */
export type HeaderViewItem = { name: string; label: string } | { label: string; views: { name: string; label: string }[] };

export interface CalendarHeaderProps {
  currentView: string;
  availableViews: { name: string; label: string }[];
  /** The buttons with their groups (default: `availableViews`, one button each). */
  viewItems?: HeaderViewItem[];
  onViewChange: (view: string) => void;
  currentDate: TZDate | Date;
  onNavigate: (direction: "prev" | "next" | "today") => void;
  localeConfig: Config;
  onExport?: (format: string) => void;
  exportOptions?: ExportOption[];
  headerLeftPlugins?: React.ReactNode[];
  headerRightPlugins?: React.ReactNode[];
  /** Disables the prev/next buttons (e.g. outside `validRange`). */
  isPrevDisabled?: boolean;
  isNextDisabled?: boolean;
}
