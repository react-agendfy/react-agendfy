/**
 * `displayEventEnd: false` hides the end of an event wherever its time is
 * written or heard, and changes neither its place nor its height.
 */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { Calendar } from "../index";
import type { EventProps } from "../types/types";
import generateTooltipContent from "../Utils/generateTooltipContent";
import { eventAriaLabel, eventTimeLabel, formatEventTimeText } from "../Utils/displayOptions";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }),
});

const event: EventProps = { id: "a", title: "Call", start: "2026-12-16T09:10:00.000Z", end: "2026-12-16T11:40:00.000Z" };
const config = (view: string, displayEventEnd?: boolean) =>
  ({ defaultView: view, timeZone: "UTC", lang: "en", slotDuration: 30, displayEventEnd }) as never;

/** Everything a view says about its events: text, tooltips and accessible names. */
const said = (container: HTMLElement) =>
  [
    container.textContent,
    ...[...container.querySelectorAll("[title], [aria-label]")].flatMap((node) => [
      node.getAttribute("title"),
      node.getAttribute("aria-label"),
    ]),
  ].join("\n");

const boxes = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("[data-event-id]")].map(({ style }) => [
    style.top,
    style.height,
    style.left,
    style.width,
  ]);

const show = async (view: string, displayEventEnd?: boolean) => {
  const { container } = render(
    <Calendar events={[event]} currentDate={new Date("2026-12-16T12:00:00Z")} config={config(view, displayEventEnd)} />
  );
  await screen.findAllByText(/Call/);
  const result = { text: said(container), boxes: boxes(container) };
  cleanup();
  return result;
};

describe.each(["month", "week", "day", "list", "agenda"])("%s view", (view) => {
  it("shows the end by default", async () => {
    const { text } = await show(view);
    expect(text).toContain("09:10");
    expect(text).toContain("11:40");
  });

  it("hides it with displayEventEnd: false, in the text, the tooltip and the accessible name", async () => {
    const { text } = await show(view, false);
    expect(text).toContain("09:10");
    expect(text).not.toContain("11:40");
    expect(text).toMatch(/Call, 09:10(\n|$)/);
  });

  it("keeps the event's place and height", async () => {
    const shown = await show(view);
    expect(shown.boxes.length).toBeGreaterThan(0);
    expect((await show(view, false)).boxes).toEqual(shown.boxes);
  });
});

describe("the common text", () => {
  const hidden = { timeZone: "UTC", displayEventEnd: false };

  it("is the same function for the time, the label and the accessible name", () => {
    expect(formatEventTimeText(event, { timeZone: "UTC" })).toBe("09:10 - 11:40");
    expect(formatEventTimeText(event, hidden)).toBe("09:10");
    expect(eventTimeLabel(event, hidden)).toBe("09:10");
    expect(eventTimeLabel({ ...event, allDay: true }, { ...hidden, all_day: "Todo o dia" })).toBe("Todo o dia");
    expect(eventAriaLabel(event, hidden)).toBe("Call, 09:10");
  });

  it("does not tell the end in the tooltip of the last day of a long event", () => {
    const long = { ...event, end: "2026-12-18T11:40:00.000Z" };
    expect(generateTooltipContent(long, true, false, true, { timeZone: "UTC" })).toContain("End: 11:40");
    const text = generateTooltipContent(long, true, false, true, hidden);
    expect(text).toContain("Start: 09:10");
    expect(text).not.toContain("11:40");
  });
});
