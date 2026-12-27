/**
 * English message catalog — the source of truth for every message key.
 * All other catalogs are typed against this object, so adding a key here
 * forces every locale to provide a translation.
 *
 * Templates use `{placeholder}` tokens resolved by `formatMessage`.
 */
const en = {
  today: "Today",
  monthView: "Month",
  weekView: "Week",
  dayView: "Day",
  resourceDayView: "Resource day",
  resourceWeekView: "Resource week",
  listView: "List",
  agenda: "Agenda",
  all_day: "All Day",
  clear_filter: "Clear Filters",
  filter_resources: "Filter Resources",
  calendar_export: "Export",
  loading: "Loading events",
  export_error: "Failed to export",
  back: "Back",
  next: "Next",
  go_to_today: "Go to today",
  current_view: "Current view: {view}. Period: {date}",
  unsupported_view: "Unsupported view",
  no_events: "There are no events for this period.",
  agenda_no_events: "There are no events for the next {days} days.",
  untitled_event: "Event",
  tooltip_start: "Start",
  tooltip_end: "End",
  invalid_slot_duration:
    "Invalid slot duration ({duration}). Make sure the end time is later than the start time and that both are valid.",
  hidden_events: "+{count} more events",
  more_events: "+{count} more",
  week_number_label: "W",
  drag_instructions: "Press Space to pick up the event, use the arrow keys to move it, press Space again to drop it or Escape to cancel.",
  drag_picked_up: "{title} picked up.",
  drag_moved: "{title}: {date}.",
  drag_refused: "{title}: {date}. Not allowed here.",
  drag_outside: "{title} is outside the calendar.",
  drag_dropped: "{title} dropped on {date}.",
  drag_stayed: "{title} stayed where it was.",
  close: "Close",
  notification_title: "Upcoming event",
  alert_title: "Event Alert",
  event_starts_at: "{title} starts at {time}",
  email_alert_subject: "Alert: {title}",
  email_alert_body:
    'The event "{title}" will start at {time}. Please check your calendar.',
  data_source_error: "Error fetching events from {source}: {message}",
} as const satisfies Record<string, string>;

export default en;
