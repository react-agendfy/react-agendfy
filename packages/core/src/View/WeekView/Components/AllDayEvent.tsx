import { useDraggable } from "@dnd-kit/core";
import type { Config, EventProps } from "../../../types/types";
import { cx, publicEventId, useEventClassNames } from "../../../context/ClassNamesContext";
import { eventColors } from "../../../Utils/colorContrast";

const titleOf = (event: EventProps, config?: Config) => event.title || config?.untitled_event || "Event";

/** The copy that follows the drag. */
export const AllDayEventPreview = ({ event, config }: { event: EventProps; config?: Config }) => (
  <div className="react-agendfy-weekview-all-day-event" style={eventColors(event.color)}>
    {titleOf(event, config)}
  </div>
);

/**
 * An event of the week's all-day row, on one of its days. It moves between
 * days with the pointer or the keyboard (Space, ←→, Space); Enter or a click
 * opens it.
 */
export const AllDayEvent = ({
  event,
  dayIndex,
  isFirst,
  isDraggable,
  onEventClick,
  config,
}: {
  event: EventProps;
  /** Offset of the day from the start of the week. */
  dayIndex: number;
  isFirst: boolean;
  isDraggable: boolean;
  onEventClick?: (event: EventProps) => void;
  config?: Config;
}) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${event.id}::all-day-${dayIndex}`,
    data: { event, allDay: { event, dayIndex } },
    disabled: !isDraggable,
  });
  const extraClassNames = useEventClassNames(event, config?.defaultView ?? "week");
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // Without a move handler dnd-kit reports it as disabled; it still opens.
      aria-disabled={undefined}
      tabIndex={isFirst ? 0 : -1}
      aria-label={`${titleOf(event, config)}, ${config?.all_day || "All day"}`}
      data-event-id={publicEventId(event)}
      className={cx("react-agendfy-weekview-all-day-event", extraClassNames)}
      style={{
        ...eventColors(event.color),
        cursor: isDraggable ? "grab" : "pointer",
        opacity: isDragging ? 0.35 : undefined,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onEventClick?.(event);
      }}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || (e.key === " " && !isDraggable)) && !isDragging) {
          e.preventDefault();
          e.stopPropagation();
          onEventClick?.(event);
          return;
        }
        listeners?.onKeyDown?.(e);
      }}
    >
      {titleOf(event, config)}
    </div>
  );
};
