import type {
  ElementKind,
  ElementStyle,
  FreehandElement,
  Point,
  SceneDocument,
  SceneElement,
  ShapeElement,
  Tool,
  Viewport,
} from "./types";

export const STORAGE_KEY = "justdraw.document.v2";

export const DEFAULT_STYLE: ElementStyle = {
  stroke: "#1d1d1f",
  fill: "transparent",
  fillStyle: "hachure",
  strokeWidth: 2,
  strokeStyle: "solid",
  opacity: 1,
  roughness: 1,
  corner: 8,
  fontSize: 18,
  textAlign: "center",
  fontFamily: "hand",
  arrowEnd: "arrow",
};

export const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };

export function createId(prefix = "el") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyDocument(title = "Untitled board"): SceneDocument {
  return {
    version: 2,
    title,
    elements: [],
    viewport: DEFAULT_VIEWPORT,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeBounds(start: Point, end: Point, square = false) {
  let dx = end.x - start.x;
  let dy = end.y - start.y;
  if (square) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * size;
    dy = Math.sign(dy || 1) * size;
  }
  return {
    x: Math.min(start.x, start.x + dx),
    y: Math.min(start.y, start.y + dy),
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
}

export function constrainLine(start: Point, end: Point): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 4;
  const snapped = Math.round(angle / step) * step;
  return { x: start.x + Math.cos(snapped) * distance, y: start.y + Math.sin(snapped) * distance };
}

export function createElement(
  kind: Exclude<ElementKind, "freehand">,
  start: Point,
  end: Point,
  style: ElementStyle = DEFAULT_STYLE,
  options: { square?: boolean; label?: string; iconKey?: string } = {},
): SceneElement {
  const box = normalizeBounds(start, end, options.square);
  const isLinear = kind === "line" || kind === "arrow";
  return {
    id: createId(kind),
    kind,
    x: isLinear ? start.x : box.x,
    y: isLinear ? start.y : box.y,
    width: isLinear ? end.x - start.x : box.width,
    height: isLinear ? end.y - start.y : box.height,
    seed: Math.floor(Math.random() * 100_000),
    style: { ...style },
    label: options.label,
    ...(kind === "icon" ? { iconKey: options.iconKey } : {}),
  } as SceneElement;
}

export function createFreehand(points: Point[], style: ElementStyle = DEFAULT_STYLE): FreehandElement {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    id: createId("freehand"),
    kind: "freehand",
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y,
    points: points.map((p) => ({ x: p.x - x, y: p.y - y, ...(p.pressure === undefined ? {} : { pressure: p.pressure }) })),
    seed: Math.floor(Math.random() * 100_000),
    style: { ...style, fill: "transparent" },
  };
}

export function createText(position: Point, kind: "text" | "note" = "text", style = DEFAULT_STYLE) {
  return createElement(
    kind,
    position,
    { x: position.x + (kind === "note" ? 180 : 160), y: position.y + (kind === "note" ? 120 : 42) },
    { ...style, fill: kind === "note" ? "#fff2a8" : "transparent", fillStyle: kind === "note" ? "solid" : style.fillStyle },
    { label: "" },
  ) as ShapeElement;
}

export function toolToKind(tool: Tool): ElementKind | null {
  return ["rectangle", "ellipse", "diamond", "arrow", "line", "freehand", "text", "note"].includes(tool)
    ? (tool as ElementKind)
    : null;
}

export function cloneElements(elements: SceneElement[], dx = 24, dy = 24): SceneElement[] {
  return elements.map((element) => ({
    ...element,
    id: createId(element.kind),
    x: element.x + dx,
    y: element.y + dy,
    style: { ...element.style },
    ...(element.kind === "freehand" ? { points: element.points.map((point) => ({ ...point })) } : {}),
  })) as SceneElement[];
}

export function patchElement(element: SceneElement, patch: Partial<SceneElement>): SceneElement {
  return { ...element, ...patch, style: { ...element.style, ...(patch.style ?? {}) } } as SceneElement;
}

export function elementBounds(element: SceneElement) {
  if (element.kind === "line" || element.kind === "arrow") {
    return normalizeBounds({ x: element.x, y: element.y }, { x: element.x + element.width, y: element.y + element.height });
  }
  return { x: element.x, y: element.y, width: element.width, height: element.height };
}

export function elementsBounds(elements: SceneElement[]) {
  if (!elements.length) return null;
  const boxes = elements.map(elementBounds);
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}

export function elementIntersectsBox(element: SceneElement, box: { x: number; y: number; width: number; height: number }) {
  const bounds = elementBounds(element);
  return bounds.x <= box.x + box.width && bounds.x + bounds.width >= box.x && bounds.y <= box.y + box.height && bounds.y + bounds.height >= box.y;
}

export function pointInElement(point: Point, element: SceneElement, padding = 8) {
  const box = elementBounds(element);
  const inBox = point.x >= box.x - padding && point.x <= box.x + box.width + padding && point.y >= box.y - padding && point.y <= box.y + box.height + padding;
  if (!inBox) return false;
  if (element.kind === "ellipse") {
    const rx = box.width / 2 + padding;
    const ry = box.height / 2 + padding;
    return rx > 0 && ry > 0 && ((point.x - box.x - box.width / 2) / rx) ** 2 + ((point.y - box.y - box.height / 2) / ry) ** 2 <= 1;
  }
  if (element.kind === "diamond") {
    const rx = box.width / 2 + padding;
    const ry = box.height / 2 + padding;
    return rx > 0 && ry > 0 && Math.abs(point.x - box.x - box.width / 2) / rx + Math.abs(point.y - box.y - box.height / 2) / ry <= 1;
  }
  const distanceToSegment = (start: Point, end: Point) => {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared)) : 0;
    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
  };
  if (element.kind === "line" || element.kind === "arrow") {
    return distanceToSegment({ x: element.x, y: element.y }, { x: element.x + element.width, y: element.y + element.height }) <= padding + element.style.strokeWidth;
  }
  if (element.kind === "freehand") {
    const points = element.points.map((item) => ({ x: element.x + item.x, y: element.y + item.y }));
    return points.some((item, index) => index > 0 && distanceToSegment(points[index - 1], item) <= padding + element.style.strokeWidth);
  }
  return true;
}

export function screenToWorld(point: Point, viewport: Viewport): Point {
  return { x: (point.x - viewport.x) / viewport.zoom, y: (point.y - viewport.y) / viewport.zoom };
}

export function zoomAt(viewport: Viewport, screenPoint: Point, nextZoom: number): Viewport {
  const zoom = Math.min(3, Math.max(0.2, nextZoom));
  const world = screenToWorld(screenPoint, viewport);
  return { zoom, x: screenPoint.x - world.x * zoom, y: screenPoint.y - world.y * zoom };
}

export function fitViewport(elements: SceneElement[], size: { width: number; height: number }): Viewport {
  if (!elements.length) return { ...DEFAULT_VIEWPORT, x: size.width / 2 - 300, y: size.height / 2 - 220 };
  const boxes = elements.map(elementBounds);
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.width));
  const maxY = Math.max(...boxes.map((b) => b.y + b.height));
  const zoom = Math.min(1.5, Math.max(0.2, Math.min((size.width - 160) / Math.max(1, maxX - minX), (size.height - 160) / Math.max(1, maxY - minY))));
  return {
    zoom,
    x: size.width / 2 - ((minX + maxX) / 2) * zoom,
    y: size.height / 2 - ((minY + maxY) / 2) * zoom,
  };
}
