/**
 * @jest-environment ./jest.time-zone-environment.cjs
 * @jest-environment-options {"timeZone": "Pacific/Auckland"}
 */
import { describeDateOnly } from "../../test-support/dateOnlyCases";

let handlers: Record<string, (event: unknown) => void> = {};
jest.mock("@dnd-kit/core", () => {
  const React = jest.requireActual("react");
  const original = jest.requireActual("@dnd-kit/core");
  return {
    ...original,
    DndContext: (props: any) => {
      handlers = props;
      return React.createElement(original.DndContext, props);
    },
  };
});

describeDateOnly("Pacific/Auckland", () => handlers);
