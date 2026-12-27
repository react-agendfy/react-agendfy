---
"@react-agendfy/core": patch
---

`displayEventEnd: false` holds in every view, and a date without a time stays on its day:

- **`displayEventEnd: false` hides the end everywhere**: in the month, week, day, list and agenda views, in the tooltips and in the names screen readers hear. It only reached `timeText` before. The event keeps its real end, so its place, its height and what a drag saves are the same. Every view now writes the time with one function.
- **Dates without a time (`"2026-12-16"`) are read in the calendar's time zone.** They were read in the browser's, so an event could be a day early or late when `config.timeZone` was another one. This covers all views, the resource, timeline and gantt views, recurring events, overlap and constraint rules, drags and reminders. Your callbacks still receive the date as you wrote it, until a drag changes it.
- The tooltip of an all-day event says "All day" instead of "00:00 - 00:00".
