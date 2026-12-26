import React, { useCallback, useMemo, useRef, useState } from 'react';
import { DragEndEvent, DragMoveEvent, DragOverEvent, DragOverlay, DragStartEvent } from "@dnd-kit/core";
import { pointerOrRect } from "../../Utils/collision";
import {
  format,
  addMinutes,
  differenceInMinutes,
  isValid,
  addDays,
  setHours,
  setMinutes,
  startOfDay,
  endOfDay,
  isSameDay,
  startOfWeek,
} from "date-fns";
import { ensureDate } from "../../Utils/DateTrannforms";
import { clipEventToDay, countSlots, isBannerEvent } from "../../Utils/weekViewHelpers";
import { formatMessage } from "../../i18n";
import { EventProps, WeekProps } from "../../types/types";
import { TZDate } from "@date-fns/tz";
import { DayColumn } from "./Components/DayColumn";
import { calculateRedLineOffset } from "../../Utils/calculateRedLineOffset";
import { useMediaQuery } from '../../hooks/useMediaQuery';
import DragPreview, { DragPreviewFrame } from "../../Components/DragPreview";
import { AllDayEvent, AllDayEventPreview } from "./Components/AllDayEvent";
import { sameStart } from "../../Utils/changeHistory";
import { getLocale } from "../../Utils/locate";
import { formatSlotLabel, showsSlotLabel, weekNumberOf } from "../../Utils/displayOptions";
import { createGridDragSnap } from "../../Utils/gridDragSnap";
import { getDayRules, getVisibleDayOffsets } from "../../Utils/calendarRange";
import { getSlotHeight, slotHeightStyle } from "../../Utils/slotHeight";
import { ViewDndScope, type DragSnapshot, type DropResolution, type ViewDragOptions } from "../../context/InteractionContext";
import { eventFromExternal, externalDragData } from "../../Utils/externalDrag";
import { useDropVerdict } from "../../hooks/useDropVerdict";


/** Set on the drags that start in the all-day row (see AllDayEvent). */
const allDayDragData = (active: DragSnapshot["active"]) =>
  active.data?.current?.allDay as { event: EventProps; dayIndex: number } | undefined;

const NO_EVENTS: EventProps[] = [];

const WEEK_DRAG: ViewDragOptions = {
  collisionDetection: pointerOrRect,
  instructions:
    "To pick up a draggable event, press space or enter. Use the arrow keys to move it to a new time slot, then press space or enter again to drop, or press escape to cancel.",
};

const WeekView = ({
  events,
  onEventUpdate,
  onEventReceive,
  onEventClick,
  onEventResize,
  onSlotClick,
  currentDate,
  onDateRangeSelect,
  slotMin = "0",
  slotMax = "24",
  config,
}: WeekProps) => {
  const isMobile = useMediaQuery('(max-width: 768px)');

  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<Date | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<Date | null>(null);

  const startHour = parseInt(slotMin, 10);
  const slotDuration = config?.slotDuration || 30;

  const numberOfSlots = useMemo(
    () => countSlots(startHour * 60, slotMax, slotDuration),
    [startHour, slotMax, slotDuration]
  );
  const endHour = startHour + (numberOfSlots * slotDuration) / 60;
  // Invalid-slot detection: the early return happens AFTER all hooks (below)
  // so hook order stays stable across renders (rules-of-hooks). The hooks
  // tolerate NaN/negative lengths (Array.from({length: NaN}) === []).
  const hasInvalidSlots = isNaN(numberOfSlots) || numberOfSlots <= 0;

  const dayRules = useMemo(
    () => getDayRules(config),
    [config]
  );

  const currentWeekStart = useMemo(
    () => startOfWeek(new TZDate(currentDate, config?.timeZone), { weekStartsOn: dayRules.weekStartsOn }),
    [currentDate, config?.timeZone, dayRules.weekStartsOn]
  );

  // Offsets from the week start of the rendered columns (hidden weekdays are
  // skipped). Mobile renders only the current day.
  const daysOfWeek = useMemo(() => {
    if (isMobile) return [(currentDate.getDay() - dayRules.weekStartsOn + 7) % 7];
    return getVisibleDayOffsets(dayRules.weekStartsOn, dayRules.hidden);
  }, [isMobile, currentDate, dayRules]);

  const timeSlots = useMemo(() => Array.from({ length: numberOfSlots }, (_, i) => i), [numberOfSlots]);

  const timeslotLabels = useMemo(() => {
    return timeSlots.map((index) => {
      const minutes = index * slotDuration;
      const hour = startHour + Math.floor(minutes / 60);
      const minute = minutes % 60;
      const time = setMinutes(setHours(startOfDay(new TZDate(currentDate, config?.timeZone)), hour), minute);
      // slotLabelInterval: label only every N minutes (empty rows keep the grid).
      return showsSlotLabel(minutes, config) ? formatSlotLabel(time, config) : "";
    });
  }, [timeSlots, currentDate, config, startHour, slotDuration]);

  const redLineOffset = useMemo(
    () => calculateRedLineOffset(currentDate, startHour, slotDuration, config?.timeZone, getSlotHeight(config)),
    [currentDate, startHour, slotDuration, config?.timeZone, config?.slotHeight]
  );

  const allDayEventsByDay = useMemo(() => {
    const mapping: { [key: number]: EventProps[] } = {};
    daysOfWeek.forEach((dayIndex) => {
      const dayDate = addDays(currentWeekStart, dayIndex);
      mapping[dayIndex] = events.filter((event: EventProps) => {
        // Banner = explicit all-day OR timed span >= 24h. A timed event that
        // merely crosses midnight stays in the time grid as clipped segments
        // (professional-calendar semantics), NOT in this row.
        if (!isBannerEvent(event, config?.timeZone)) return false;
        const eventStart = ensureDate(event.start, config?.timeZone);
        const eventEnd = ensureDate(event.end, config?.timeZone);
        // The end is exclusive (FullCalendar/iCal): an all-day event ending
        // at 00:00 on the 22nd covers the 21st only.
        // Computed in the CALENDAR time zone (a plain Date would use the
        // host's, shifting the day when the two differ).
        const lastMoment =
          eventEnd.getTime() > eventStart.getTime()
            ? new TZDate(eventEnd.getTime() - 1, config?.timeZone)
            : eventEnd;
        return dayDate >= startOfDay(eventStart) && dayDate <= endOfDay(lastMoment);
      });
    });
    return mapping;
  }, [daysOfWeek, currentWeekStart, events, config?.timeZone]);

  // Drag preview: the dragged event is drawn in a DragOverlay (above every
  // slot and column) that moves in whole slots/columns, while the original
  // stays in place as a ghost. The drop lands exactly where the preview is.
  const containerRef = useRef<HTMLDivElement | null>(null);
  // One snap state per view: the preview and the drop share its result.
  const gridSnap = useMemo(() => createGridDragSnap(), []);
  const [activeDrag, setActiveDrag] = useState<EventProps | null>(null);
  // One slot down / one column across per arrow key (measured at drag start).
  const keyboardStepRef = useRef<{ x: number; y: number } | null>(null);
  // Latest drag event, to revalidate after a key press (dnd-kit may scroll
  // instead of moving, which fires no onDragMove).
  const lastDragRef = useRef<DragSnapshot | null>(null);
  const { verdict: dropVerdict, check: checkDrop, clear: clearDrop } = useDropVerdict();

  const handleDragStart = useCallback((event: DragStartEvent) => {
    lastDragRef.current = event;
    const { active } = event;
    clearDrop();
    // An item from outside: the preview follows the pointer (no snap — it
    // has no position in the grid), and the slot under the pointer decides.
    const external = externalDragData(active);
    if (external) {
      keyboardStepRef.current = null;
      gridSnap.begin(containerRef.current, 0);
      setActiveDrag(onEventReceive ? eventFromExternal(external, new Date()) : null);
      return;
    }
    const allDay = allDayDragData(active);
    const dragged = allDay?.event ?? events.find((e: EventProps) => e.id === active?.id);
    const slot = containerRef.current?.querySelector(".react-agendfy-weektimeslot");
    const column = containerRef.current?.querySelector(".react-agendfy-weekview-day-column");
    // Keep the preview inside the grid: between slotMin and slotMax, and
    // between the first and last rendered column.
    let bounds;
    if (allDay) {
      // Between days only, from the day it was picked up on.
      const from = daysOfWeek.indexOf(allDay.dayIndex);
      bounds = { minSlots: 0, maxSlots: 0, minColumns: -from, maxColumns: daysOfWeek.length - 1 - from };
    } else if (dragged) {
      const start = new TZDate(ensureDate(dragged.start, config?.timeZone), config?.timeZone);
      const fromGridStart = start.getHours() * 60 + start.getMinutes() - startHour * 60;
      const length = differenceInMinutes(ensureDate(dragged.end, config?.timeZone), start);
      const fromColumn = daysOfWeek.indexOf((start.getDay() - dayRules.weekStartsOn + 7) % 7);
      bounds = {
        minSlots: -Math.floor(fromGridStart / slotDuration),
        maxSlots: Math.floor(((endHour - startHour) * 60 - fromGridStart - length) / slotDuration),
        minColumns: fromColumn < 0 ? 0 : -fromColumn,
        maxColumns: fromColumn < 0 ? 0 : daysOfWeek.length - 1 - fromColumn,
      };
    }
    const slotPx = slot?.getBoundingClientRect().height ?? 0;
    const columnPx = column?.getBoundingClientRect().width ?? 0;
    keyboardStepRef.current = slotPx ? { x: columnPx, y: slotPx } : null;
    gridSnap.begin(containerRef.current, slotPx, columnPx, bounds);
    if (dragged) setActiveDrag(dragged);
  }, [events, gridSnap, config?.timeZone, startHour, endHour, slotDuration, daysOfWeek, dayRules.weekStartsOn, clearDrop, onEventReceive]);

  /** Where the dragged event lands for this drag state (null: nowhere). */
  const resolveDrop = useCallback((event: DragSnapshot): DropResolution | null => {
    const { active, over } = event;
    const snapped = gridSnap.result();

    // All-day row: whole days, whatever is under the pointer.
    const allDay = active && allDayDragData(active);
    if (allDay) {
      const to = daysOfWeek[daysOfWeek.indexOf(allDay.dayIndex) + (snapped?.columns ?? 0)] ?? allDay.dayIndex;
      if (dayRules.isDisabled(addDays(currentWeekStart, to))) return null;
      const shift = (date: string | Date) =>
        new Date(addDays(ensureDate(date, config?.timeZone), to - allDay.dayIndex).getTime()).toISOString();
      const { event: moved } = allDay;
      return { dragged: moved, updated: { ...moved, start: shift(moved.start), end: shift(moved.end) } };
    }

    if (!active?.id || !over?.id) return null;

    const external = externalDragData(active);
    if (external) {
      if (!onEventReceive) return null;
      const start = new Date(over.id);
      if (!isValid(start) || dayRules.isDisabled(start)) return null;
      return { updated: eventFromExternal(external, start), external };
    }

    const baseTime = new TZDate(new Date(over.id), config?.timeZone);
    if (!isValid(baseTime)) return null;

    const draggedEvent = events.find((ev: EventProps) => ev.id === active.id);
    if (!draggedEvent) return null;

    const originalStart = new TZDate(ensureDate(draggedEvent.start, config?.timeZone), config?.timeZone);
    const duration = differenceInMinutes(
      ensureDate(draggedEvent.end, config?.timeZone),
      originalStart
    );

    // With layout, the drop is EXACTLY the snapped preview: the original
    // time moved by the snapped slots, in the column the preview sits in
    // (rendered columns, so hidden weekdays are skipped). Without layout
    // (tests) fall back to the slot under the pointer (`over.id`,
    // pointerWithin); adding a transform offset to it would double-count
    // the drag (bug B8).
    let newStartTime: Date = baseTime;
    if (snapped) {
      const fromColumn = daysOfWeek.indexOf((originalStart.getDay() - dayRules.weekStartsOn + 7) % 7);
      const toColumn = Math.min(daysOfWeek.length - 1, Math.max(0, (fromColumn < 0 ? 0 : fromColumn) + snapped.columns));
      const dayDiff = fromColumn < 0 ? 0 : daysOfWeek[toColumn] - daysOfWeek[fromColumn];
      newStartTime = addMinutes(addDays(originalStart, dayDiff), snapped.slots * slotDuration);
    }

    // Normalize to canonical UTC ISO ("Z", not "+00:00") — same convention
    // as the resize path, so event date strings stay uniform library-wide.
    return {
      dragged: draggedEvent,
      updated: {
        ...draggedEvent,
        start: new Date(newStartTime.getTime()).toISOString(),
        end: new Date(addMinutes(newStartTime, duration).getTime()).toISOString(),
      },
    };
  }, [events, config?.timeZone, slotDuration, gridSnap, daysOfWeek, dayRules, currentWeekStart, onEventReceive]);

  // Live validation: the preview turns invalid where the drop would be refused.
  const handleDragMove = useCallback((event: DragMoveEvent | DragOverEvent | DragSnapshot) => {
    lastDragRef.current = event;
    const result = resolveDrop(event);
    checkDrop(result?.updated ?? null, result?.dragged, result?.external ? "receive" : "move");
  }, [resolveDrop, checkDrop]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { delta } = event;
    const result = resolveDrop(event);
    gridSnap.end();
    setActiveDrag(null);
    clearDrop();
    if (!result) return;

    if (result.external) {
      onEventReceive?.(result.updated, result.external.data);
      return;
    }

    // Consider both axes so a horizontal drag (moving to another day column)
    // is not misclassified as a click and discarded.
    if (!delta || (Math.abs(delta.x) < 5 && Math.abs(delta.y) < 5)) {
      if (result.dragged) onEventClick?.(result.dragged);
      return;
    }

    // Dropped back where it was: nothing to save.
    if (result.dragged && sameStart(result.dragged, result.updated)) return;

    if (typeof onEventUpdate === "function") {
      onEventUpdate(result.updated);
    }
  }, [resolveDrop, gridSnap, clearDrop, onEventClick, onEventUpdate, onEventReceive]);

  const handleDragCancel = useCallback(() => {
    gridSnap.end();
    setActiveDrag(null);
    clearDrop();
  }, [gridSnap, clearDrop]);

  // Keyboard drags move in whole slots (↑↓) and columns (←→).
  const handleKeyboardStep = useCallback((dx: number, dy: number) => {
    gridSnap.step(dy, dx);
    if (lastDragRef.current) handleDragMove(lastDragRef.current);
  }, [gridSnap, handleDragMove]);

  const handleSelectionMouseDown = useCallback((slotTime: Date) => {
    if (!slotTime) return;
    setIsSelecting(true);
    setSelectionStart(slotTime);
    setSelectionEnd(slotTime);
  }, []);

  const handleSelectionMouseMove = useCallback((slotTime: Date) => {
    if (isSelecting && slotTime) {
      setSelectionEnd(slotTime);
    }
  }, [isSelecting]);

  const handleSelectionMouseUp = useCallback(() => {
    if (isSelecting && selectionStart && selectionEnd && onDateRangeSelect) {
    const start = selectionStart < selectionEnd ? selectionStart : selectionEnd;
    const end = selectionStart > selectionEnd ? selectionStart : selectionEnd;
    const finalEnd = addMinutes(end, slotDuration);

    onDateRangeSelect({
      start: start.toISOString(),
      end: finalEnd.toISOString(),
      isMultiDay: !isSameDay(start, end),
    });
    }
    setIsSelecting(false);
    setSelectionStart(null);
    setSelectionEnd(null);
  }, [isSelecting, selectionStart, selectionEnd, onDateRangeSelect, slotDuration]);

  const isSlotSelected = useCallback((slotTime: Date) => {
    if (!isSelecting || !selectionStart || !selectionEnd || !slotTime) return false;
    const start = selectionStart < selectionEnd ? selectionStart : selectionEnd;
    const end = selectionStart > selectionEnd ? selectionStart : selectionEnd;
    return slotTime >= start && slotTime <= end;
  }, [isSelecting, selectionStart, selectionEnd]);

  // Timed events indexed once per render by the slot they start in
  // ("yyyy-MM-dd HH:mm", calendar zone). Looking every event up again for
  // each of the ~200 slots of a week built hundreds of thousands of zoned
  // dates per render (≈2s per drop on a busy week). A start between slot
  // lines belongs to the slot below it (WeekTimeSlot offsets it), as in the
  // day view; exact matching used to drop such events (10:15 with 30-min
  // slots never showed).
  const eventsBySlot = useMemo(() => {
    const tz = config?.timeZone;
    const index = new Map<string, EventProps[]>();
    const gridStart = startHour * 60;
    for (const event of events) {
      // Recurring events arrive pre-expanded from the calendar context.
      if (isBannerEvent(event, tz)) continue;
      const start = ensureDate(event.start, tz);
      const lastMs = Math.max(ensureDate(event.end, tz).getTime(), start.getTime() + 1);
      // One segment per day touched: a midnight-crossing event renders as
      // clipped segments (the continuation starts at 00:00).
      for (let day = startOfDay(new TZDate(start, tz)); day.getTime() < lastMs; day = addDays(day, 1)) {
        const segment = clipEventToDay(event, day, tz);
        if (!segment) continue;
        const segStart = new TZDate(ensureDate(segment.start), tz);
        const fromGrid = segStart.getHours() * 60 + segStart.getMinutes() - gridStart;
        if (fromGrid < 0) continue; // before slotMin: not on the grid
        const slotMinutes = gridStart + Math.floor(fromGrid / slotDuration) * slotDuration;
        const key = `${format(segStart, "yyyy-MM-dd")} ${String(Math.floor(slotMinutes / 60)).padStart(2, "0")}:${String(slotMinutes % 60).padStart(2, "0")}`;
        const bucket = index.get(key);
        if (bucket) bucket.push(segment);
        else index.set(key, [segment]);
      }
    }
    return index;
  }, [events, config?.timeZone, startHour, slotDuration]);

  const getEvents = useCallback(
    (slotTime: string) =>
      eventsBySlot.get(format(new TZDate(slotTime, config?.timeZone), "yyyy-MM-dd HH:mm")) ?? NO_EVENTS,
    [eventsBySlot, config?.timeZone]
  );

  const isDraggable = useMemo(() => typeof onEventUpdate === "function", [onEventUpdate]);

  if (hasInvalidSlots) {
    return (
      <div className="react-agendfy-weekview-error">
        {formatMessage(
          config?.invalid_slot_duration,
          { duration: config?.slotDuration ?? "" },
          "{duration} de tempo inválido. Certifique-se de que a hora final seja maior que a hora inicial e que sejam horas válidas."
        )}
      </div>
    );
  }

  const locale = getLocale(config?.lang);

  return (
    <ViewDndScope
      handlers={{
        onDragStart: handleDragStart,
        onDragMove: handleDragMove,
        onDragOver: handleDragMove,
        onDragEnd: handleDragEnd,
        onDragCancel: handleDragCancel,
        keyboardStep: () => keyboardStepRef.current,
        onKeyboardStep: handleKeyboardStep,
      }}
      options={WEEK_DRAG}
    >
      <div
        ref={containerRef}
        className="react-agendfy-weekview-container"
        style={slotHeightStyle(config)}
        role="grid"
        aria-label={`${format(addDays(currentWeekStart, daysOfWeek[0] ?? 0), "d MMM yyyy", { locale })} - ${format(addDays(currentWeekStart, daysOfWeek[daysOfWeek.length - 1] ?? 6), "d MMM yyyy", { locale })}`}
      >
        {config?.allDaySlot !== false && (
        <div className="react-agendfy-weekview-all-day" role="row">
          <div className="react-agendfy-weekview-all-day-label" role="rowheader">
            <div className="react-agendfy-weekview-all-day-text">{config?.all_day}</div>
          </div>
          {daysOfWeek.map((dayIndex) => {
            const dayDate = addDays(currentWeekStart, dayIndex);
            const dayAllDayEvents = allDayEventsByDay[dayIndex] || [];
            return (
              <div
                key={dayIndex}
                className="react-agendfy-weekview-all-day-column"
                role="gridcell"
                aria-label={format(dayDate, "EEEE, d MMMM yyyy", { locale })}
              >
                {dayAllDayEvents.map((event) => (
                  <AllDayEvent
                    key={event.id}
                    event={event}
                    dayIndex={dayIndex}
                    // One tab stop per event: its first day of the week.
                    isFirst={!allDayEventsByDay[daysOfWeek[daysOfWeek.indexOf(dayIndex) - 1]]?.includes(event)}
                    isDraggable={isDraggable}
                    onEventClick={onEventClick}
                    config={config}
                  />
                ))}
              </div>
            );
          })}
        </div>
        )}
        <div
          className="react-agendfy-weekview-timeslot-grid"
          onMouseUp={handleSelectionMouseUp}
          onMouseLeave={handleSelectionMouseUp}
          role="row"
        >
          <div className="react-agendfy-weekview-timeslot-label">
            <div className="react-agendfy-weekview-timeslot-label-top">
              {config?.weekNumbers && (
                <span className="react-agendfy-week-number" title={`${config?.week_number_label ?? "W"}${weekNumberOf(currentWeekStart, config)}`}>
                  {`${config?.week_number_label ?? "W"}${weekNumberOf(currentWeekStart, config)}`}
                </span>
              )}
            </div>
            {timeslotLabels.map((label, index) => (
              <div key={`hour-${index}`} className="react-agendfy-weekview-timeslot">
                {label}
              </div>
            ))}
          </div>
          {daysOfWeek.map((dayIndex) => {
            const dayDate = addDays(currentWeekStart, dayIndex);
            return (
              <div
                key={dayIndex}
                className={`react-agendfy-weekview-day-column ${dayIndex !== daysOfWeek[daysOfWeek.length - 1] ? "react-agendfy-border-right" : ""}`}
              >
                <DayColumn
                  dayDate={dayDate}
                  events={events}
                  timeSlots={timeSlots}
                  parsedSlotMin={startHour}
                  parsedSlotMax={endHour}
                  onEventClick={onEventClick}
                  onEventResize={onEventResize}
                  onSlotClick={onSlotClick}
                  redLineOffset={redLineOffset}
                  config={config}
                  getEventsForDay={getEvents}
                  isDraggable={isDraggable}
                  onSelectionMouseDown={handleSelectionMouseDown}
                  onSelectionMouseMove={handleSelectionMouseMove}
                  isSlotSelected={isSlotSelected}
                  isDisabled={dayRules.isDisabled(dayDate)}
                />
              </div>
            );
          })}
        </div>
      </div>
      <DragOverlay modifiers={[gridSnap.modifier]} dropAnimation={null} zIndex={1000}>
        {activeDrag &&
          (isBannerEvent(activeDrag, config?.timeZone) ? (
            <DragPreviewFrame invalid={dropVerdict}>
              <AllDayEventPreview event={activeDrag} config={config} />
            </DragPreviewFrame>
          ) : (
            <DragPreview event={activeDrag} config={config} invalid={dropVerdict} />
          ))}
      </DragOverlay>
    </ViewDndScope>
  );
};

export default WeekView;