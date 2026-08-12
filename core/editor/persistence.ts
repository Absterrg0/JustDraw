import { DEFAULT_STYLE, DEFAULT_VIEWPORT, emptyDocument } from "./model";
import type { ElementKind, SceneDocument, SceneElement } from "./types";

const KINDS = new Set<ElementKind>(["rectangle", "ellipse", "diamond", "arrow", "line", "freehand", "text", "note", "icon"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finite(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function parseElement(value: unknown): SceneElement | null {
  if (!isRecord(value) || typeof value.kind !== "string" || !KINDS.has(value.kind as ElementKind) || typeof value.id !== "string") return null;
  const kind = value.kind as ElementKind;
  const styleValue = isRecord(value.style) ? value.style : {};
  const base = {
    id: value.id,
    kind,
    x: finite(value.x),
    y: finite(value.y),
    width: finite(value.width),
    height: finite(value.height),
    seed: finite(value.seed, 1),
    style: {
      ...DEFAULT_STYLE,
      stroke: typeof styleValue.stroke === "string" ? styleValue.stroke : DEFAULT_STYLE.stroke,
      fill: typeof styleValue.fill === "string" ? styleValue.fill : DEFAULT_STYLE.fill,
      strokeWidth: finite(styleValue.strokeWidth, DEFAULT_STYLE.strokeWidth),
      opacity: finite(styleValue.opacity, DEFAULT_STYLE.opacity),
      roughness: finite(styleValue.roughness, DEFAULT_STYLE.roughness),
      corner: finite(styleValue.corner, DEFAULT_STYLE.corner),
      fontSize: finite(styleValue.fontSize, DEFAULT_STYLE.fontSize),
      strokeStyle: ["solid", "dashed", "dotted"].includes(String(styleValue.strokeStyle)) ? styleValue.strokeStyle : "solid",
      textAlign: ["left", "center", "right"].includes(String(styleValue.textAlign)) ? styleValue.textAlign : "center",
    },
    ...(typeof value.label === "string" ? { label: value.label } : {}),
    ...(typeof value.iconKey === "string" ? { iconKey: value.iconKey } : {}),
  };
  if (kind === "freehand") {
    const points = Array.isArray(value.points)
      ? value.points.filter(isRecord).map((point) => ({ x: finite(point.x), y: finite(point.y) }))
      : [];
    if (points.length < 2) return null;
    return { ...base, kind, points } as SceneElement;
  }
  return base as SceneElement;
}

export function parseDocument(raw: string | null): SceneDocument | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== 2 || !Array.isArray(value.elements)) return null;
    const elements = value.elements.map(parseElement).filter((element): element is SceneElement => Boolean(element));
    const viewport = isRecord(value.viewport)
      ? { x: finite(value.viewport.x), y: finite(value.viewport.y), zoom: Math.min(3, Math.max(0.2, finite(value.viewport.zoom, 1))) }
      : DEFAULT_VIEWPORT;
    return {
      version: 2,
      title: typeof value.title === "string" && value.title.trim() ? value.title.slice(0, 120) : "Untitled board",
      elements,
      viewport,
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function migrateLegacyDocument(raw: string | null): SceneDocument | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const legacy = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed.elements) ? parsed.elements : null;
    if (!legacy) return null;
    const elements: SceneElement[] = legacy.flatMap((entry, index) => {
      if (!isRecord(entry)) return [];
      const legacyType = String(entry.type ?? entry.kind ?? "rectangle").toLowerCase();
      const kind: ElementKind = legacyType.includes("circle") ? "ellipse" : legacyType.includes("pencil") ? "freehand" : KINDS.has(legacyType as ElementKind) ? legacyType as ElementKind : "rectangle";
      const x = finite(entry.x ?? entry.startX);
      const y = finite(entry.y ?? entry.startY);
      const width = finite(entry.width, finite(entry.endX) - x);
      const height = finite(entry.height, finite(entry.endY) - y);
      const base = { id: `legacy_${index}`, kind, x, y, width, height, seed: index * 7919 + 17, style: { ...DEFAULT_STYLE } };
      if (kind === "freehand") {
        const rawPoints = Array.isArray(entry.points) ? entry.points : [];
        const points = rawPoints.filter(isRecord).map((point) => ({ x: finite(point.x) - x, y: finite(point.y) - y }));
        return points.length > 1 ? [{ ...base, kind, points } as SceneElement] : [];
      }
      return [base as SceneElement];
    });
    return elements.length ? { ...emptyDocument("Imported board"), elements } : null;
  } catch {
    return null;
  }
}
