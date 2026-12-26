import type { CalendarHeaderProps } from "../types/types";

type Views = CalendarHeaderProps["availableViews"];
type Items = NonNullable<CalendarHeaderProps["viewItems"]>;

/** The name people read for a view ("Mês"), from the header's own buttons. */
export const viewLabel = (view: string, items: Items = [], views: Views = []): string =>
  [...items.flatMap((item) => ("views" in item ? item.views : [item])), ...views].find((v) => v.name === view)
    ?.label ?? view;
