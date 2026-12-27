---
"@react-agendfy/core": minor
---

A drag saves the right day, all-day events move in the week view, and the bundle is about half the size:

- **Month view: a drag saved another day** when the browser and `config.timeZone` were in different time zones (Lisbon and Luanda, one hour apart, were enough). The drop is now read in the calendar's time zone. The same goes for an item dropped from outside on a disabled day.
- **Week view: all-day events can be moved** between days, with the pointer or the keyboard (Space, ←→, Space), and opened with Enter or a click. One tab stop per event.
- A click on an event in the day view no longer calls `onEventUpdate` when there is no `onEventClick`, and a drag that ends where it began calls nothing in the week and day views.
- The week and day views show the last hour: `slotMax` is now `"24:00"` by default, and `"23:59"` means the end of the day, as it already did in the resource views. A slot that `slotMax` cuts is shown whole.
- Events without `color` use the default colour in the week, day and resource views too (`--agendfy-color-event-default`); they had no background.
- **Languages load on demand.** `en`, `pt`, `pt-BR`, `es`, `fr` and `ar` are in the bundle; the date names of any other language are a chunk that loads when used. Until it arrives the names are in English, with the right first day of the week. New export `loadLocale(lang)`, to load one before the first render or before a server render.
- `jspdf` is no longer a dependency of the core, which never used it (`plugin-export-pdf` has its own).
- Accessibility: the week's column headers belong to a row; the days of other months are readable (they were faded to 2.4:1); the labels of days, of the previous and next buttons and of the current view are in the calendar's language. The previous button now reads "Back: Month" and not "Back month". New message `current_view`.
- Screen readers hear a drag in the calendar's language, with the event's title and the day and time it would land on, instead of English texts with internal ids. New messages `drag_*`.
- The name of a day is now its content (the date, then its events) and not an `aria-label`: look for a cell by `data-date`, or by a name that starts with the date. The label of the "+N more" link contains its text (`hidden_events` is now "+{count} more events").
