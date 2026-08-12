import { describe, expect, it } from "vitest";
import { commitHistory, createHistory, redoHistory, undoHistory } from "./history";
import { DEFAULT_STYLE, createElement, createFreehand, createText, elementIntersectsBox, normalizeBounds, pointInElement, screenToWorld, zoomAt } from "./model";
import { migrateLegacyDocument, parseDocument } from "./persistence";
import { freehandOutlinePath, roughCacheSize, roughElementPaths } from "./rough";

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

  it("creates an editable text or note element exactly at the placement point", () => {
    const position = { x: 48, y: 72 };
    const text = createText(position, "text");
    const note = createText(position, "note");
    expect(text).toMatchObject({ kind: "text", x: 48, y: 72, width: 160, height: 42, label: "" });
    expect(note).toMatchObject({ kind: "note", x: 48, y: 72, width: 180, height: 120, label: "", style: { fill: "#fff2a8", fillStyle: "solid" } });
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

  it("defaults new elements to authentic sketch and hand text styles", () => {
    expect(DEFAULT_STYLE).toMatchObject({ fillStyle: "hachure", fontFamily: "hand", arrowEnd: "arrow" });
  });

  it("detects elements crossed by a marquee", () => {
    const element = createElement("rectangle", { x: 40, y: 40 }, { x: 120, y: 90 });
    expect(elementIntersectsBox(element, { x: 0, y: 0, width: 60, height: 60 })).toBe(true);
    expect(elementIntersectsBox(element, { x: 200, y: 200, width: 20, height: 20 })).toBe(false);
  });
});

describe("authentic rendering", () => {
  it("produces stable cached Rough.js paths for the same seeded element", () => {
    const element = { ...createElement("rectangle", { x: 0, y: 0 }, { x: 180, y: 100 }, { ...DEFAULT_STYLE, fill: "#fff0ed" }), seed: 4242 };
    const before = roughCacheSize();
    const first = roughElementPaths(element);
    const second = roughElementPaths(element);
    expect(second).toBe(first);
    expect(first.length).toBeGreaterThan(1);
    expect(roughCacheSize()).toBeGreaterThanOrEqual(before);
  });

  it("turns pressure samples and taps into filled freehand outlines", () => {
    const stroke = createFreehand([{ x: 0, y: 0, pressure: .2 }, { x: 20, y: 8, pressure: .8 }, { x: 40, y: 0, pressure: .4 }]);
    expect(stroke.points[1].pressure).toBe(.8);
    expect(freehandOutlinePath(stroke.points, 3, false)).toMatch(/^M .+ Z$/);
    expect(freehandOutlinePath([{ x: 5, y: 5 }], 3)).toContain("Z");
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

  it("fills new style fields when reading an older version-2 document", () => {
    const raw = JSON.stringify({ version: 2, title: "Old v2", viewport: { x: 0, y: 0, zoom: 1 }, elements: [{ id: "old", kind: "rectangle", x: 0, y: 0, width: 80, height: 50, seed: 7, style: { stroke: "#111", fill: "#eee", strokeWidth: 2 } }] });
    expect(parseDocument(raw)?.elements[0].style).toMatchObject({ fillStyle: "hachure", fontFamily: "hand", arrowEnd: "arrow" });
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
