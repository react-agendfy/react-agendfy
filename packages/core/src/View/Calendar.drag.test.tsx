/**
 * What a drag saves: the right day when the browser and the calendar are in
 * different time zones, all-day events in the week view, and nothing for a
 * drag that ends where it began.
 */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Calendar } from "../index";

let handlers: Record<string, (event: unknown) => void> = {};
jest.mock("@dnd-kit/core", () => {
  const original = jest.requireActual("@dnd-kit/core");
  return {
    ...original,
    DndContext: (props: any) => {
      handlers = props;
      return <original.DndContext {...props} />;
    },
  };
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }),
});

const config = (view: string, timeZone: string, lang = "en") =>
  ({ defaultView: view, timeZone, lang, slotDuration: 30, weekStartsOn: 1 }) as never;

const cell = (date: string) => document.querySelector<HTMLElement>(`[role="gridcell"][data-date="${date}"]`)!;

/** The droppable id of a month cell: midnight of the day in the calendar's zone. */
const drop = (event: object, over: string, delta = { x: 200, y: 0 }) =>
  act(async () => {
    handlers.onDragEnd({ active: { id: "a", data: { current: { event } } }, over: { id: over }, delta });
  });

// One of these is never the zone of the machine that runs the test.
describe.each([
  ["Pacific/Auckland", "2026-12-15T20:00:00.000Z", "2026-12-17T11:00:00.000Z", "2026-12-17T20:00:00.000Z"],
  ["America/Los_Angeles", "2026-12-16T17:00:00.000Z", "2026-12-18T08:00:00.000Z", "2026-12-18T17:00:00.000Z"],
])("month view in %s", (timeZone, start, midnightOf18, expected) => {
  it("saves the day of the cell, at the same time of day", async () => {
    const event = { id: "a", title: "Visit", start, end: new Date(Date.parse(start) + 3600000).toISOString() };
    const onEventUpdate = jest.fn();
    render(
      <Calendar events={[event]} currentDate={new Date(start)} onEventUpdate={onEventUpdate} config={config("month", timeZone)} />
    );
    await screen.findByText("Visit");
    // The event is on the 16th, at 09:00.
    expect(cell("2026-12-16")).toContainElement(screen.getByText("Visit"));
    await drop(event, midnightOf18);
    expect(onEventUpdate).toHaveBeenCalledTimes(1);
    expect(onEventUpdate.mock.calls[0][0]).toMatchObject({
      start: expected,
      end: new Date(Date.parse(expected) + 3600000).toISOString(),
    });
    expect(cell("2026-12-18")).toContainElement(screen.getByText("Visit"));
  });
});

describe("all-day events in the week view", () => {
  const event = { id: "a", title: "Fair", allDay: true, start: "2026-12-15T23:00:00.000Z", end: "2026-12-17T23:00:00.000Z" };
  // Columns of 100px and slots of 40px, which jsdom does not lay out.
  const rect = { width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40, x: 0, y: 0, toJSON() {} };
  beforeEach(() => {
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect as DOMRect);
  });
  afterEach(() => jest.restoreAllMocks());

  const mount = async (props: object = {}) => {
    const onEventUpdate = jest.fn();
    const onEventClick = jest.fn();
    render(
      <Calendar
        events={[event]}
        currentDate={new Date("2026-12-16T12:00:00Z")}
        onEventUpdate={onEventUpdate}
        onEventClick={onEventClick}
        config={config("week", "Africa/Luanda")}
        {...props}
      />
    );
    const chips = await screen.findAllByRole("button", { name: "Fair, All Day" });
    return { chips, onEventUpdate, onEventClick };
  };
  const drag = async (chip: HTMLElement, keys: string[]) => {
    chip.focus();
    for (const code of ["Space", ...keys, "Space"]) {
      await act(async () => {
        fireEvent.keyDown(document.activeElement ?? chip, { code, key: code === "Space" ? " " : code });
        await new Promise((done) => setTimeout(done, 20));
      });
    }
  };

  it("have one tab stop, on their first day", async () => {
    const { chips } = await mount();
    expect(chips.map((chip) => chip.tabIndex)).toEqual([0, -1]);
  });

  it("move by whole days with the keyboard, keeping their length", async () => {
    const { chips, onEventUpdate } = await mount();
    await drag(chips[0], ["ArrowLeft"]);
    expect(onEventUpdate).toHaveBeenCalledTimes(1);
    expect(onEventUpdate.mock.calls[0][0]).toMatchObject({
      id: "a",
      start: "2026-12-14T23:00:00.000Z",
      end: "2026-12-16T23:00:00.000Z",
    });
  });

  it("do not leave the week, and save nothing where they were", async () => {
    const { chips, onEventUpdate } = await mount();
    await drag(chips[0], ["ArrowDown"]);
    expect(onEventUpdate).not.toHaveBeenCalled();
    await drag(chips[0], Array(9).fill("ArrowLeft"));
    expect(onEventUpdate.mock.calls[0][0].start).toBe("2026-12-13T23:00:00.000Z");
  });

  it("open with Enter and with a click", async () => {
    const { chips, onEventClick, onEventUpdate } = await mount();
    fireEvent.keyDown(chips[0], { key: "Enter", code: "Enter" });
    fireEvent.click(chips[0]);
    expect(onEventClick).toHaveBeenCalledTimes(2);
    expect(onEventUpdate).not.toHaveBeenCalled();
  });

  it("stay put without a move handler", async () => {
    const { chips } = await mount({ config: { ...(config("week", "Africa/Luanda") as object), editable: false } });
    expect(chips[0].style.cursor).toBe("pointer");
    expect(chips[0]).not.toHaveAttribute("aria-disabled");
  });
});

describe("a drag that ends where it began", () => {
  const event = { id: "a", title: "Call", start: "2026-12-16T09:00:00.000Z", end: "2026-12-16T10:00:00.000Z" };
  it.each([
    ["day", { x: 0, y: 0 }],
    ["day", { x: 0, y: 9 }],
    ["week", { x: 0, y: 9 }],
  ])("saves nothing in the %s view", async (view, delta) => {
    const onEventUpdate = jest.fn();
    render(<Calendar events={[event]} currentDate={new Date(event.start)} onEventUpdate={onEventUpdate} config={config(view, "UTC")} />);
    await screen.findByText(/Call/);
    await drop(event, event.start, delta);
    expect(onEventUpdate).not.toHaveBeenCalled();
  });
});

describe("grid, names and roles", () => {
  const at = new Date("2026-12-16T12:00:00Z");
  const late = [{ id: "a", title: "Late", start: "2026-12-16T23:30:00.000Z", end: "2026-12-16T23:50:00.000Z" }];

  it.each([["week", undefined], ["day", undefined], ["week", "23:59"], ["day", "23:59"]])(
    "the %s view shows the last hour (slotMax %s)",
    async (view, slotMax) => {
      const base = config(view, "UTC") as object;
      render(<Calendar events={late} currentDate={at} config={(slotMax ? { ...base, slotMax } : base) as never} />);
      expect(await screen.findByText(/Late/)).toBeInTheDocument();
    }
  );

  it("column headers of the week belong to a row, and not to a cell", async () => {
    render(<Calendar events={[]} currentDate={at} config={config("week", "UTC")} />);
    const headers = await screen.findAllByRole("columnheader");
    expect(headers).toHaveLength(7);
    headers.forEach((header) => {
      expect(header.closest('[role="row"]')).not.toBeNull();
      expect(header.closest('[role="gridcell"]')).toBeNull();
    });
  });

  it("labels are in the calendar's language", async () => {
    render(<Calendar events={[]} currentDate={at} config={config("month", "UTC", "pt")} />);
    expect(await screen.findByRole("gridcell", { name: "16 dezembro 2026" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior: Mês" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Seguinte: Mês" })).toBeInTheDocument();
    expect(screen.getByText("Vista atual: Mês. Período: 16/12/2026")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(await screen.findAllByRole("gridcell", { name: /16 dezembro 2026/ })).toHaveLength(2);
  });

  it("a language outside the bundle loads its names", async () => {
    render(<Calendar events={[]} currentDate={at} config={config("month", "UTC", "de")} />);
    expect(await screen.findByText("Dezember 2026")).toBeInTheDocument();
    expect(await screen.findByRole("gridcell", { name: "16 Dezember 2026" })).toBeInTheDocument();
  });

  it("an event without a colour has the default one in the week view", async () => {
    render(<Calendar events={late} currentDate={at} config={config("week", "UTC")} />);
    const block = (await screen.findByText(/Late/)).closest<HTMLElement>("[data-event-id]")!;
    expect(block.getAttribute("style")).toContain("--agendfy-color-event-default");
  });
});

describe("what a screen reader hears while dragging", () => {
  const start = "2026-12-16T09:00:00.000Z";
  const event = { id: "a", title: "Consulta", start, end: "2026-12-16T10:00:00.000Z" };
  beforeEach(() => {
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40, x: 0, y: 0, toJSON() {},
    } as DOMRect);
  });
  afterEach(() => jest.restoreAllMocks());

  const mount = async (events: object[], props: object = {}) => {
    render(
      <Calendar
        events={events as never}
        currentDate={new Date(start)}
        onEventUpdate={jest.fn()}
        config={config("week", "UTC", "pt")}
        {...props}
      />
    );
    return (await screen.findAllByRole("button", { name: /^Consulta,/ }))[0];
  };
  const press = (chip: HTMLElement, code: string) =>
    act(async () => {
      fireEvent.keyDown(document.activeElement ?? chip, { code, key: code === "Space" ? " " : code });
      await new Promise((done) => setTimeout(done, 20));
    });
  const heard = () => document.querySelector('[id^="DndLiveRegion"]')!.textContent;

  it("the instructions are in the calendar's language", async () => {
    const chip = await mount([event]);
    const help = document.getElementById(chip.getAttribute("aria-describedby")!);
    expect(help).toHaveTextContent(/^Prima Espaço para pegar no evento/);
  });

  it("the event and the day of each step, and what came of it", async () => {
    const chip = await mount([{ ...event, allDay: true, start: "2026-12-16T00:00:00.000Z", end: "2026-12-17T00:00:00.000Z" }]);
    chip.focus();
    await press(chip, "Space");
    expect(heard()).toBe("Pegou em Consulta.");
    await press(chip, "ArrowLeft");
    expect(heard()).toBe("Consulta: terça-feira, 15 dezembro.");
    await press(chip, "Space");
    expect(heard()).toBe("Largou Consulta em terça-feira, 15 dezembro.");
  });

  it("a drag that is cancelled, or ends where it began, changed nothing", async () => {
    const chip = await mount([{ ...event, allDay: true, start: "2026-12-16T00:00:00.000Z", end: "2026-12-17T00:00:00.000Z" }]);
    chip.focus();
    for (const keys of [["Space", "ArrowLeft", "Escape"], ["Space", "ArrowDown", "Space"], ["Space", "Space"]]) {
      for (const key of keys) await press(chip, key);
      expect(heard()).toBe("Consulta ficou onde estava.");
    }
  });

  it("a place the rules refuse", async () => {
    const allDay = { ...event, allDay: true, start: "2026-12-16T00:00:00.000Z", end: "2026-12-17T00:00:00.000Z" };
    const chip = await mount([allDay], {
      config: { ...(config("week", "UTC", "pt") as object), eventAllow: () => false },
    });
    chip.focus();
    await press(chip, "Space");
    await press(chip, "ArrowLeft");
    expect(heard()).toBe("Consulta: terça-feira, 15 dezembro. Não é permitido aqui.");
    await press(chip, "Space");
    expect(heard()).toBe("Consulta ficou onde estava.");
  });
});

describe("labels contain the text people see", () => {
  it("in the month: days, events and the +N link", async () => {
    const events = Array.from({ length: 5 }, (_, i) => ({
      id: String(i), title: `Outra ${i}`, start: "2026-12-16T12:00:00.000Z", end: "2026-12-16T13:00:00.000Z",
    }));
    render(<Calendar events={events} currentDate={new Date("2026-12-16T12:00:00Z")} config={config("month", "UTC", "pt")} />);
    const more = await screen.findByText("+2 mais");
    expect(more).toHaveAccessibleName("+2 mais eventos");
    expect(screen.getByRole("button", { name: "Outra 0, 12:00 - 13:00" })).toHaveTextContent("Outra 0 12:00");
    expect(screen.getByRole("gridcell", { name: /^16 dezembro 2026 .*Outra 0/ })).not.toHaveAttribute("aria-label");
  });
});
