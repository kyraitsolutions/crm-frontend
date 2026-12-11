import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./msw/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Browser APIs jsdom lacks; Radix popovers and cmdk lists call them.
if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
Element.prototype.scrollIntoView ||= function () {};
// jsdom logs "Not implemented: window.scrollTo" for every page that scrolls to the top.
window.scrollTo = (() => {}) as typeof window.scrollTo;
Element.prototype.hasPointerCapture ||= () => false;
Element.prototype.releasePointerCapture ||= function () {};
