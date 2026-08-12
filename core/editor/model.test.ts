import { describe, expect, it } from "vitest";
import { commitHistory, createHistory, redoHistory, undoHistory } from "./history";
import { DEFAULT_STYLE, createElement, normalizeBounds, pointInElement, screenToWorld, zoomAt } from "./model";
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

  it("hit-tests geometry instead of only bounding boxes", () => {
    const line = createElement("line", { x: 0, y: 0 }, { x: 100, y: 100 });
    const ellipse = createElement("ellipse", { x: 0, y: 0 }, { x: 100, y: 60 });
    expect(pointInElement({ x: 50, y: 52 }, line, 4)).toBe(true);
    expect(pointInElement({ x: 10, y: 90 }, line, 4)).toBe(false);
    expect(pointInElement({ x: 50, y: 30 }, ellipse, 2)).toBe(true);
    expect(pointInElement({ x: 2, y: 2 }, ellipse, 2)).toBe(false);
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

  it("preserves legacy geometry, text, and drawing style", () => {
    const legacy = JSON.stringify([
      { type: "circle", x: 100, y: 80, radiusX: 30, radiusY: 20, color: "blue", strokeWidth: 4, text: "Node" },
      { type: "Line", x1: 20, y1: 30, x2: 90, y2: 75, color: "red", strokeWidth: 2 },
      { type: "Text", x: 150, y: 120, text: "Hello", fontSize: 24, color: "purple" },
      { type: "Pencil", points: [{ x: 5, y: 8 }, { x: 25, y: 28 }], color: "green", strokeWidth: 6 },
    ]);
    const migrated = migrateLegacyDocument(legacy);
    expect(migrated?.elements[0]).toMatchObject({ kind: "ellipse", x: 70, y: 60, width: 60, height: 40, label: "Node", style: { stroke: "#4f6df5", strokeWidth: 4 } });
    expect(migrated?.elements[1]).toMatchObject({ kind: "line", x: 20, y: 30, width: 70, height: 45 });
    expect(migrated?.elements[2]).toMatchObject({ kind: "text", label: "Hello", style: { fontSize: 24, stroke: "#7656b4" } });
    expect(migrated?.elements[3]).toMatchObject({ kind: "freehand", x: 5, y: 8, width: 20, height: 20, points: [{ x: 0, y: 0 }, { x: 20, y: 20 }] });
  });
});
