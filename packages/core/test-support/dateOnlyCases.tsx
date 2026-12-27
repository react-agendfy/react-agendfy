/**
 * Events with dates without a time ("2026-12-16"): the day they say is the
 * day they are on, wherever the browser is and whatever the calendar's zone.
 * Each `dateOnly.*.test.tsx` runs these cases with the machine in one zone.
 */
import React from "react";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Calendar } from "../src/index";
import type { EventProps } from "../src/types/types";
import { ensureDate, startOfDateOnly } from "../src/Utils/DateTrannforms";
import { validateChange } from "../src/Utils/changeRules";
import { expandRecurrences } from "../src/Utils/recurrence";
import { normalizeEvents, toPublicEvent } from "../src/Utils/resources";

/** The calendar's zones, with the instant 2026-12-16 begins in each. */
const ZONES: [string, string, string][] = [
  ["Pacific/Auckland", "2026-12-15T11:00:00.000Z", "2026-12-17T11:00:00.000Z"],
  ["Africa/Luanda", "2026-12-15T23:00:00.000Z", "2026-12-17T23:00:00.000Z"],
  ["UTC", "2026-12-16T00:00:00.000Z", "2026-12-18T00:00:00.000Z"],
  ["America/Sao_Paulo", "2026-12-16T03:00:00.000Z", "2026-12-18T03:00:00.000Z"],
  ["America/Los_Angeles", "2026-12-16T08:00:00.000Z", "2026-12-18T08:00:00.000Z"],
];

const fair: EventProps = { id: "a", title: "Fair", allDay: true, start: "2026-12-16", end: "2026-12-17" };
const config = (view: string, timeZone: string) =>
  ({ defaultView: view, timeZone, lang: "en", slotDuration: 30, weekStartsOn: 1 }) as never;

/** The days on which the event is drawn. */
const daysOf = (title: string) => [
  ...new Set(
    screen
      .getAllByText(title)
      .map((node) => node.closest("[data-date]")?.getAttribute("data-date"))
      .filter(Boolean)
  ),
];

export const describeDateOnly = (hostZone: string, handlers: () => Record<string, (event: unknown) => void>) => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }),
  });

  it("runs with the machine in the zone it says", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(hostZone);
    expect(new Date(2026, 11, 16).getTime()).toBe(startOfDateOnly("2026-12-16", hostZone).getTime());
  });

  describe.each(ZONES)("calendar in %s", (timeZone, midnight, midnightOf18) => {
    const noon = new Date(Date.parse(midnight) + 12 * 3600000);
    const mount = (view: string, events: EventProps[] = [fair], props: object = {}) =>
      render(<Calendar events={events} currentDate={noon} config={config(view, timeZone)} {...props} />);

    it("reads the day in the calendar's zone", () => {
      expect(ensureDate("2026-12-16", timeZone).getTime()).toBe(Date.parse(midnight));
      const [event] = normalizeEvents([fair], [], timeZone);
      expect(event.start).toBe(midnight);
      // The host gets back what it wrote, and nothing internal is listed.
      expect(toPublicEvent(event)).toEqual(fair);
      expect(Object.getOwnPropertySymbols(toPublicEvent(event))).toEqual([]);
      expect(JSON.stringify(event)).not.toContain("written");
    });

    it("draws it on that day in the month", async () => {
      mount("month");
      await screen.findAllByText("Fair");
      expect(daysOf("Fair")).toEqual(["2026-12-16"]);
    });

    it("draws it on that day in the week", async () => {
      mount("week");
      const chips = await screen.findAllByRole("button", { name: "Fair, All Day" });
      expect(chips).toHaveLength(1);
      // The all-day row has a cell for each day, from Monday the 14th.
      const row = chips[0].closest('[role="row"]')!;
      const cell = chips[0].closest('[role="gridcell"]')!;
      expect([...row.querySelectorAll('[role="gridcell"]')].indexOf(cell)).toBe(2);
    });

    it("draws it on that day only in the day view", async () => {
      // The day view has no row for all-day events: this one lasts an hour.
      const hour = { ...fair, allDay: false, end: new Date(Date.parse(midnight) + 3600000).toISOString() };
      mount("day", [hour]);
      expect((await screen.findAllByText(/Fair/)).length).toBeGreaterThan(0);
      cleanup();
      for (const days of [-1, 1]) {
        const other = new Date(noon.getTime() + days * 24 * 3600000);
        render(<Calendar events={[hour]} currentDate={other} config={config("day", timeZone)} />);
        await waitFor(() => expect(document.querySelector(".react-agendfy-dayview-container")).not.toBeNull());
        expect(screen.queryByText(/Fair/)).toBeNull();
        cleanup();
      }
    });

    it.each(["list", "agenda"])("puts it under that day in the %s", async (view) => {
      mount(view);
      const row = (await screen.findByText("Fair")).closest("[data-event-id]")!;
      const heading = row.parentElement!.parentElement!.querySelector("h2, h3, h4")!;
      expect(heading.textContent).toMatch(/16/);
      expect(heading.textContent).not.toMatch(/15|17/);
    });

    it("gives a click the event as it was written", async () => {
      const onEventClick = jest.fn();
      mount("month", [fair], { onEventClick });
      act(() => screen.getAllByText("Fair")[0].click());
      expect(onEventClick.mock.calls[0][0]).toEqual(fair);
    });

    it("saves the day of the cell it is dropped on", async () => {
      const onEventUpdate = jest.fn();
      mount("month", [fair], { onEventUpdate });
      await screen.findAllByText("Fair");
      const [event] = normalizeEvents([fair], [], timeZone);
      await act(async () => {
        handlers().onDragEnd({
          active: { id: "a", data: { current: { event } } },
          over: { id: midnightOf18 },
          delta: { x: 200, y: 0 },
        });
      });
      expect(onEventUpdate).toHaveBeenCalledTimes(1);
      const saved = onEventUpdate.mock.calls[0][0];
      expect(new Date(saved.start).getTime()).toBe(Date.parse(midnightOf18));
      // As long as before.
      expect(new Date(saved.end).getTime() - new Date(saved.start).getTime()).toBe(24 * 3600000);
      expect(daysOf("Fair")).toEqual(["2026-12-18"]);
    });

    it("repeats on the day of the rule", () => {
      const weekly = { ...fair, recurrence: "FREQ=WEEKLY;COUNT=2" } as EventProps;
      const from = new Date("2026-12-01T00:00:00Z");
      const to = new Date("2026-12-31T00:00:00Z");
      const starts = expandRecurrences([weekly], from, to, timeZone).map((e) => e.start);
      expect(starts).toEqual([midnight, new Date(Date.parse(midnight) + 7 * 86400000).toISOString()]);
    });

    it("collides with what is on that day, and not on the day before", () => {
      const hour = (from: number): EventProps => ({
        id: "b",
        title: "Call",
        start: new Date(Date.parse(midnight) + from * 3600000).toISOString(),
        end: new Date(Date.parse(midnight) + (from + 1) * 3600000).toISOString(),
      });
      const verdict = (event: EventProps) =>
        validateChange({ kind: "move", event, source: "user" } as never, {
          config: { timeZone, eventOverlap: false } as never,
          eventsInRange: () => [fair],
          resources: [],
          events: () => [fair],
        } as never);
      expect(verdict(hour(0))).toMatchObject({ ok: false, reason: "overlap" });
      expect(verdict(hour(23))).toMatchObject({ ok: false, reason: "overlap" });
      expect(verdict(hour(-1))).toBe(true);
      expect(verdict(hour(24))).toBe(true);
    });
  });
};
