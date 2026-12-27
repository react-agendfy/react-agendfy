import { useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import type { Active, Announcements } from "@dnd-kit/core";
import type { ViewDragOptions } from "../context/InteractionContext";
import type { Config, EventProps, Resource } from "../types/types";
import { sameStart } from "../Utils/changeHistory";
import { formatEventTime, formatIn } from "../Utils/displayOptions";
import { externalDragData } from "../Utils/externalDrag";
import { eventResourceIds } from "../Utils/resources";
import { en, formatMessage } from "../i18n";
import type { DropOutcome } from "./useDropVerdict";

const isAllDay = (event: EventProps) => !!(event.allDay || event.isAllDay);
/** The label of a resource, also of one inside a group (`children`). */
const labelOf = (id: string, resources: Resource[]): string | undefined => {
  for (const resource of resources) {
    if (String(resource.id) === id) return resource.title ?? resource.name;
    const inside = labelOf(id, resource.children ?? []);
    if (inside) return inside;
  }
};
const resourceKey = (event: EventProps) => eventResourceIds(event).join("|");

/** What a screen reader hears for a drop: the day, the time and the resource. */
const placeOf = (event: EventProps, config?: Config, resources: Resource[] = []) =>
  [
    formatIn(event.start, "EEEE, d MMMM", config),
    !isAllDay(event) && formatEventTime(event.start, config),
    ...eventResourceIds(event).map((id) => labelOf(id, resources)),
  ]
    .filter(Boolean)
    .join(", ");

/** Whether the drop would change the event. */
const changes = ({ updated, dragged }: DropOutcome) =>
  !!updated &&
  !(
    dragged &&
    sameStart(dragged, updated) &&
    isAllDay(dragged) === isAllDay(updated) &&
    resourceKey(dragged) === resourceKey(updated)
  );

/**
 * A view's drag options with the screen-reader texts in the calendar's
 * language. `outcome` is where the drag would land now (useDropVerdict).
 * The announcements keep their identity and read the latest config.
 */
export const useDragOptions = (
  base: ViewDragOptions,
  outcome: RefObject<DropOutcome | null>,
  config?: Config,
  resources?: Resource[]
): ViewDragOptions => {
  const latest = useRef({ config, resources });
  useEffect(() => {
    latest.current = { config, resources };
  });

  // `moving`: until it first moves, "picked up" stands. `previous`: the
  // outcome left by the drag before this one.
  const drag = useRef<{ moving: boolean; previous: DropOutcome | null }>({ moving: false, previous: null });

  const instructions = config?.drag_instructions ?? en.drag_instructions;
  return useMemo(() => {
    const say = (
      key: "drag_picked_up" | "drag_moved" | "drag_refused" | "drag_outside" | "drag_dropped" | "drag_stayed",
      active: Active,
      event?: EventProps
    ) => {
      const { config, resources } = latest.current;
      const dragged = active.data.current?.event as EventProps | undefined;
      const title =
        dragged?.title || externalDragData(active)?.template.title || config?.untitled_event || en.untitled_event;
      return formatMessage(config?.[key], { title, date: event ? placeOf(event, config, resources) : "" }, en[key]);
    };
    const current = () => (outcome.current === drag.current.previous ? null : outcome.current);
    const whereNow = ({ active }: { active: Active }) => {
      const now = current();
      if (!now) return undefined;
      drag.current.moving ||= changes(now);
      if (!drag.current.moving) return undefined;
      if (!now.updated) return say("drag_outside", active);
      return say(now.rejection ? "drag_refused" : "drag_moved", active, now.updated);
    };
    const announcements: Announcements = {
      onDragStart: ({ active }) => {
        drag.current = { moving: false, previous: outcome.current };
        return say("drag_picked_up", active);
      },
      // Both: a step may keep the same droppable.
      onDragMove: whereNow,
      onDragOver: whereNow,
      onDragEnd: ({ active }) => {
        const last = current();
        return last?.updated && !last.rejection && changes(last)
          ? say("drag_dropped", active, last.updated)
          : say("drag_stayed", active);
      },
      onDragCancel: ({ active }) => say("drag_stayed", active),
    };
    return { ...base, instructions, announcements };
  }, [base, outcome, instructions]);
};
