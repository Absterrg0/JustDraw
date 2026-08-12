import { DEFAULT_STYLE, DEFAULT_VIEWPORT, emptyDocument } from "./model";
import type { ElementKind, SceneDocument, SceneElement } from "./types";

const KINDS = new Set<ElementKind>(["rectangle", "ellipse", "diamond", "arrow", "line", "freehand", "text", "note", "icon"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function finite(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const LEGACY_COLORS: Record<string, string> = {
  black: "#1d1d1f",
  red: "#e05b52",
  blue: "#4f6df5",
  green: "#5f7d1b",
  yellow: "#c89920",
  purple: "#7656b4",
};

function legacyStyle(value: Record<string, unknown>) {
  const color = typeof value.color === "string" ? value.color : "black";
  return {
    ...DEFAULT_STYLE,
    stroke: LEGACY_COLORS[color] ?? color,
    strokeWidth: Math.max(1, finite(value.strokeWidth, DEFAULT_STYLE.strokeWidth)),
    fontSize: Math.max(8, finite(value.fontSize, DEFAULT_STYLE.fontSize)),
  };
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
      fillStyle: ["hachure", "cross-hatch", "solid"].includes(String(styleValue.fillStyle)) ? styleValue.fillStyle : DEFAULT_STYLE.fillStyle,
      strokeWidth: finite(styleValue.strokeWidth, DEFAULT_STYLE.strokeWidth),
      opacity: finite(styleValue.opacity, DEFAULT_STYLE.opacity),
      roughness: finite(styleValue.roughness, DEFAULT_STYLE.roughness),
      corner: finite(styleValue.corner, DEFAULT_STYLE.corner),
      fontSize: finite(styleValue.fontSize, DEFAULT_STYLE.fontSize),
      strokeStyle: ["solid", "dashed", "dotted"].includes(String(styleValue.strokeStyle)) ? styleValue.strokeStyle : "solid",
      textAlign: ["left", "center", "right"].includes(String(styleValue.textAlign)) ? styleValue.textAlign : "center",
      fontFamily: ["hand", "sans", "mono"].includes(String(styleValue.fontFamily)) ? styleValue.fontFamily : DEFAULT_STYLE.fontFamily,
      arrowEnd: ["none", "arrow", "triangle"].includes(String(styleValue.arrowEnd)) ? styleValue.arrowEnd : DEFAULT_STYLE.arrowEnd,
    },
    ...(typeof value.label === "string" ? { label: value.label } : {}),
    ...(typeof value.iconKey === "string" ? { iconKey: value.iconKey } : {}),
  };
  if (kind === "freehand") {
    const points = Array.isArray(value.points)
      ? value.points.filter(isRecord).map((point) => ({ x: finite(point.x), y: finite(point.y), ...(typeof point.pressure === "number" ? { pressure: Math.min(1, Math.max(0, point.pressure)) } : {}) }))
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
      const style = legacyStyle(entry);
      const label = typeof entry.text === "string" ? entry.text : undefined;
      const base = { id: `legacy_${index}`, kind, x: 0, y: 0, width: 0, height: 0, seed: index * 7919 + 17, style, ...(label ? { label } : {}) };
      if (kind === "freehand") {
        const rawPoints = Array.isArray(entry.points) ? entry.points : [];
        const absolutePoints = rawPoints.filter(isRecord).map((point) => ({ x: finite(point.x), y: finite(point.y) }));
        if (absolutePoints.length < 2) return [];
        const x = Math.min(...absolutePoints.map((point) => point.x));
        const y = Math.min(...absolutePoints.map((point) => point.y));
        const width = Math.max(...absolutePoints.map((point) => point.x)) - x;
        const height = Math.max(...absolutePoints.map((point) => point.y)) - y;
        return [{ ...base, kind, x, y, width, height, points: absolutePoints.map((point) => ({ x: point.x - x, y: point.y - y })) } as SceneElement];
      }
      if (kind === "line" || kind === "arrow") {
        const x = finite(entry.x1 ?? entry.x ?? entry.startX);
        const y = finite(entry.y1 ?? entry.y ?? entry.startY);
        return [{ ...base, kind, x, y, width: finite(entry.x2 ?? entry.endX, x) - x, height: finite(entry.y2 ?? entry.endY, y) - y } as SceneElement];
      }
      if (kind === "ellipse") {
        const radiusX = Math.abs(finite(entry.radiusX, finite(entry.width) / 2));
        const radiusY = Math.abs(finite(entry.radiusY, finite(entry.height) / 2));
        const centerX = finite(entry.x ?? entry.startX);
        const centerY = finite(entry.y ?? entry.startY);
        return [{ ...base, kind, x: centerX - radiusX, y: centerY - radiusY, width: radiusX * 2, height: radiusY * 2 } as SceneElement];
      }
      if (kind === "diamond") {
        const width = Math.abs(finite(entry.width));
        const height = Math.abs(finite(entry.height));
        return [{ ...base, kind, x: finite(entry.x) - width / 2, y: finite(entry.y) - height / 2, width, height } as SceneElement];
      }
      if (kind === "text") {
        const fontSize = style.fontSize;
        const lines = (label ?? "").split("\n");
        const width = Math.max(80, ...lines.map((line) => line.length * fontSize * 0.62));
        const height = Math.max(fontSize * 1.4, lines.length * fontSize * 1.2);
        return [{ ...base, kind, x: finite(entry.x) - width / 2, y: finite(entry.y) - height / 2, width, height } as SceneElement];
      }
      const rawX = finite(entry.x ?? entry.startX);
      const rawY = finite(entry.y ?? entry.startY);
      const rawWidth = finite(entry.width, finite(entry.endX) - rawX);
      const rawHeight = finite(entry.height, finite(entry.endY) - rawY);
      return [{ ...base, kind, x: Math.min(rawX, rawX + rawWidth), y: Math.min(rawY, rawY + rawHeight), width: Math.abs(rawWidth), height: Math.abs(rawHeight) } as SceneElement];
    });
    return elements.length ? { ...emptyDocument("Imported board"), elements } : null;
  } catch {
    return null;
  }
}
