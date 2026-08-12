import type { Point, SceneElement } from "./types";

function noise(seed: number, index: number) {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 2;
}

export function roughLinePath(x1: number, y1: number, x2: number, y2: number, seed: number, roughness: number, pass = 0) {
  const amount = roughness * 1.15;
  const mx = (x1 + x2) / 2 + noise(seed + pass * 97, 1) * amount;
  const my = (y1 + y2) / 2 + noise(seed + pass * 97, 2) * amount;
  return `M ${x1 + noise(seed, pass + 3) * amount} ${y1 + noise(seed, pass + 4) * amount} Q ${mx} ${my} ${x2 + noise(seed, pass + 5) * amount} ${y2 + noise(seed, pass + 6) * amount}`;
}

export function smoothFreehandPath(points: Point[]) {
  if (points.length < 2) return "";
  if (points.length === 2) return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const middle = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
    path += ` Q ${points[i].x} ${points[i].y} ${middle.x} ${middle.y}`;
  }
  const last = points.at(-1) as Point;
  path += ` L ${last.x} ${last.y}`;
  return path;
}

export function elementPath(element: SceneElement, pass = 0) {
  const { x, y, width: w, height: h, seed } = element;
  const rough = element.style.roughness;
  if (element.kind === "line" || element.kind === "arrow") return roughLinePath(x, y, x + w, y + h, seed, rough, pass);
  if (element.kind === "freehand") return smoothFreehandPath(element.points.map((point) => ({ x: x + point.x, y: y + point.y })));
  if (element.kind === "ellipse") {
    const j = rough * 0.6;
    return `M ${x + w / 2 + noise(seed, pass) * j} ${y} C ${x + w + j} ${y} ${x + w + j} ${y + h} ${x + w / 2} ${y + h} C ${x - j} ${y + h} ${x - j} ${y} ${x + w / 2} ${y}`;
  }
  const j = rough * .72;
  const jx = (index: number) => noise(seed + pass * 131, index) * j;
  if (element.kind === "diamond") return `M ${x + w / 2 + jx(1)} ${y + jx(2)} L ${x + w + jx(3)} ${y + h / 2 + jx(4)} L ${x + w / 2 + jx(5)} ${y + h + jx(6)} L ${x + jx(7)} ${y + h / 2 + jx(8)} Z`;
  const r = Math.min(element.style.corner, Math.abs(w) / 2, Math.abs(h) / 2);
  return `M ${x + r + jx(1)} ${y + jx(2)} L ${x + w - r + jx(3)} ${y + jx(4)} Q ${x + w + jx(5)} ${y + jx(6)} ${x + w + jx(7)} ${y + r + jx(8)} L ${x + w + jx(9)} ${y + h - r + jx(10)} Q ${x + w + jx(11)} ${y + h + jx(12)} ${x + w - r + jx(13)} ${y + h + jx(14)} L ${x + r + jx(15)} ${y + h + jx(16)} Q ${x + jx(17)} ${y + h + jx(18)} ${x + jx(19)} ${y + h - r + jx(20)} L ${x + jx(21)} ${y + r + jx(22)} Q ${x + jx(23)} ${y + jx(24)} ${x + r + jx(1)} ${y + jx(2)} Z`;
}

export function dashArray(style: SceneElement["style"]["strokeStyle"], width: number) {
  if (style === "dashed") return `${width * 5} ${width * 3}`;
  if (style === "dotted") return `${width} ${width * 2.5}`;
  return undefined;
}
