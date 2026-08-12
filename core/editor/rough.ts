import rough from "roughjs";
import getStroke from "perfect-freehand";
import type { Drawable, Options, PathInfo } from "roughjs/bin/core";
import type { Point, SceneElement } from "./types";

const generator = rough.generator();
const pathCache = new Map<string, PathInfo[]>();
const CACHE_LIMIT = 1200;

function cacheKey(element: SceneElement) {
  const { kind, x, y, width, height, seed, style } = element;
  return JSON.stringify([kind, x, y, width, height, seed, style.stroke, style.fill, style.fillStyle, style.strokeWidth, style.strokeStyle, style.roughness, style.corner, style.arrowEnd]);
}

function adaptiveRoughness(element: SceneElement) {
  const size = Math.min(Math.abs(element.width), Math.abs(element.height));
  const scale = size < 32 ? 0.5 : size < 80 ? 0.75 : 1;
  return element.style.roughness * scale;
}

function optionsFor(element: SceneElement): Options {
  const { style } = element;
  const dash = dashArray(style.strokeStyle, style.strokeWidth);
  return {
    seed: Math.max(1, Math.floor(element.seed)),
    stroke: style.stroke,
    strokeWidth: style.strokeWidth,
    fill: style.fill === "transparent" ? undefined : style.fill,
    fillStyle: style.fillStyle,
    fillWeight: Math.max(0.6, style.strokeWidth / 2),
    hachureGap: Math.max(4, style.strokeWidth * 4),
    hachureAngle: -41,
    roughness: adaptiveRoughness(element),
    bowing: 1,
    curveFitting: 0.95,
    strokeLineDash: dash,
    disableMultiStroke: style.strokeStyle !== "solid",
    preserveVertices: element.kind === "diamond",
  };
}

function roundedRectanglePath(element: SceneElement) {
  const { x, y, width: w, height: h } = element;
  const r = Math.min(element.style.corner, Math.abs(w) / 2, Math.abs(h) / 2);
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - r} Q ${x + w} ${y + h} ${x + w - r} ${y + h} H ${x + r} Q ${x} ${y + h} ${x} ${y + h - r} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
}

function arrowDrawables(element: SceneElement, options: Options) {
  const x2 = element.x + element.width;
  const y2 = element.y + element.height;
  const drawables: Drawable[] = [generator.line(element.x, element.y, x2, y2, options)];
  if (element.style.arrowEnd === "none") return drawables;
  const angle = Math.atan2(element.height, element.width);
  const length = Math.min(22, Math.max(11, Math.hypot(element.width, element.height) * 0.16)) + element.style.strokeWidth;
  const spread = Math.PI / 6;
  const left: [number, number] = [x2 - Math.cos(angle - spread) * length, y2 - Math.sin(angle - spread) * length];
  const right: [number, number] = [x2 - Math.cos(angle + spread) * length, y2 - Math.sin(angle + spread) * length];
  const headOptions = { ...options, seed: Math.max(1, Math.floor(element.seed + 771)) };
  if (element.style.arrowEnd === "triangle") {
    drawables.push(generator.polygon([[x2, y2], left, right], { ...headOptions, fill: element.style.stroke, fillStyle: "solid" }));
  } else {
    drawables.push(generator.linearPath([left, [x2, y2], right], headOptions));
  }
  return drawables;
}

export function roughElementPaths(element: SceneElement) {
  const key = cacheKey(element);
  const cached = pathCache.get(key);
  if (cached) return cached;
  const options = optionsFor(element);
  let drawables: Drawable[];
  if (element.kind === "line") drawables = [generator.line(element.x, element.y, element.x + element.width, element.y + element.height, options)];
  else if (element.kind === "arrow") drawables = arrowDrawables(element, options);
  else if (element.kind === "ellipse") drawables = [generator.ellipse(element.x + element.width / 2, element.y + element.height / 2, element.width, element.height, options)];
  else if (element.kind === "diamond") drawables = [generator.polygon([[element.x + element.width / 2, element.y], [element.x + element.width, element.y + element.height / 2], [element.x + element.width / 2, element.y + element.height], [element.x, element.y + element.height / 2]], options)];
  else drawables = [generator.path(roundedRectanglePath(element), options)];
  const result = drawables.flatMap((drawable) => generator.toPaths(drawable));
  if (pathCache.size >= CACHE_LIMIT) pathCache.delete(pathCache.keys().next().value as string);
  pathCache.set(key, result);
  return result;
}

export function roughCacheSize() {
  return pathCache.size;
}

export function freehandOutlinePath(points: Point[], strokeWidth: number, simulatePressure = true) {
  if (!points.length) return "";
  const outline = getStroke(points.map((point) => [point.x, point.y, point.pressure ?? 0.5]), {
    size: Math.max(2, strokeWidth * 2.15),
    thinning: 0.58,
    smoothing: 0.62,
    streamline: 0.48,
    simulatePressure,
    start: { cap: true, taper: 0 },
    end: { cap: true, taper: 0 },
    last: true,
  });
  if (!outline.length) return "";
  if (outline.length === 1) {
    const [x, y] = outline[0];
    return `M ${x - strokeWidth} ${y} a ${strokeWidth} ${strokeWidth} 0 1 0 ${strokeWidth * 2} 0 a ${strokeWidth} ${strokeWidth} 0 1 0 ${-strokeWidth * 2} 0 Z`;
  }
  if (outline.length === 2) {
    const [[x1, y1], [x2, y2]] = outline;
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  }
  const [firstX, firstY] = outline[0];
  let path = `M ${firstX.toFixed(2)} ${firstY.toFixed(2)} Q`;
  for (let index = 1; index < outline.length - 1; index += 1) {
    const [x, y] = outline[index];
    const [nextX, nextY] = outline[index + 1];
    path += ` ${x.toFixed(2)} ${y.toFixed(2)} ${((x + nextX) / 2).toFixed(2)} ${((y + nextY) / 2).toFixed(2)}`;
  }
  return `${path} Z`;
}

export function dashArray(style: SceneElement["style"]["strokeStyle"], width: number): number[] | undefined {
  if (style === "dashed") return [width * 5, width * 3];
  if (style === "dotted") return [width, width * 2.5];
  return undefined;
}
