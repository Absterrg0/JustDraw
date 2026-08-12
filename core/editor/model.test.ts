import { describe, expect, it } from "vitest";
import { commitHistory, createHistory, redoHistory, undoHistory } from "./history";
import { DEFAULT_STYLE, createElement, normalizeBounds, screenToWorld, zoomAt } from "./model";
import { migrateLegacyDocument, parseDocument } from "./persistence";

describe("editor model", () => {
  it("normalizes reverse drags and constrains squares", () => {
    expect(normalizeBounds({ x: 30, y: 40 }, { x: 10, y: 5 })).toEqual({ x: 10, y: 5, width: 20, height: 35 });
    expect(normalizeBounds({ x: 0, y: 0 }, { x: -10, y: 20 }, true)).toEqual({ x: -20, y: 0, width: 20, height: 20 });
  });

  it("creates serializable scene elements", () => {
    const element = createElement("rectangle", { x: 40, y: 50 }, { x: 10, y: 20 }, DEFAULT_STYLE);
    expect(element).toMatchObject({ kind: "rectangle", x: 10, y: 20, width: 30, height: 30 });
    expect(() => JSON.stringify(element)).not.toThrow();
  });

  it("moves backward and forward through history", () => {
    const initial = createHistory([1]);
    const changed = commitHistory(initial, [1, 2]);
    expect(undoHistory(changed).present).toEqual([1]);
    expect(redoHistory(undoHistory(changed)).present).toEqual([1, 2]);
  });

  it("keeps pointer position stable while zooming", () => {
    const viewport = { x: 10, y: 20, zoom: 1 };
    const screen = { x: 250, y: 180 };
    const world = screenToWorld(screen, viewport);
    const next = zoomAt(viewport, screen, 2);
    expect(screenToWorld(screen, next)).toEqual(world);
  });
});

describe("persistence", () => {
  it("rejects malformed documents", () => {
    expect(parseDocument("nope")).toBeNull();
    expect(parseDocument(JSON.stringify({ version: 1, elements: [] }))).toBeNull();
  });

  it("sanitizes valid documents", () => {
    const parsed = parseDocument(JSON.stringify({ version: 2, title: "Board", elements: [], viewport: { x: 1, y: 2, zoom: 99 } }));
    expect(parsed?.viewport.zoom).toBe(3);
    expect(parsed?.title).toBe("Board");
  });

  it("migrates legacy rectangles", () => {
    const migrated = migrateLegacyDocument(JSON.stringify([{ type: "rectangle", startX: 10, startY: 20, endX: 50, endY: 70 }]));
    expect(migrated?.elements[0]).toMatchObject({ kind: "rectangle", x: 10, y: 20, width: 40, height: 50 });
  });
});
