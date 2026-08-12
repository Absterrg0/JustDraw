import { DEFAULT_STYLE, createElement } from "./model";
import type { SceneElement } from "./types";

const ink = "#1d1d1f";
const blue = "#e9edff";
const coral = "#fff0ed";
const lime = "#f1f7dd";

export function systemFlowTemplate(origin = { x: 160, y: 150 }): SceneElement[] {
  const style = { ...DEFAULT_STYLE, roughness: 0.8 };
  const client = createElement("icon", origin, { x: origin.x + 150, y: origin.y + 92 }, { ...style, fill: blue }, { label: "Web client", iconKey: "browser" });
  const api = createElement("icon", { x: origin.x + 260, y: origin.y }, { x: origin.x + 410, y: origin.y + 92 }, { ...style, fill: coral }, { label: "API service", iconKey: "api" });
  const db = createElement("icon", { x: origin.x + 520, y: origin.y }, { x: origin.x + 670, y: origin.y + 92 }, { ...style, fill: lime }, { label: "Database", iconKey: "database" });
  const a1 = createElement("arrow", { x: origin.x + 160, y: origin.y + 46 }, { x: origin.x + 248, y: origin.y + 46 }, style);
  const a2 = createElement("arrow", { x: origin.x + 420, y: origin.y + 46 }, { x: origin.x + 508, y: origin.y + 46 }, style);
  return [client, api, db, a1, a2];
}

export function productMapTemplate(origin = { x: 180, y: 100 }): SceneElement[] {
  const style = { ...DEFAULT_STYLE, roughness: 1 };
  const hub = createElement("ellipse", { x: origin.x + 245, y: origin.y + 140 }, { x: origin.x + 420, y: origin.y + 240 }, { ...style, fill: blue }, { label: "Product" });
  const labels = [
    ["Discover", 0, 0, coral],
    ["Design", 480, 0, lime],
    ["Build", 480, 310, blue],
    ["Measure", 0, 310, "#f4efe5"],
  ] as const;
  const items: SceneElement[] = [hub];
  for (const [label, dx, dy, fill] of labels) {
    items.push(createElement("note", { x: origin.x + dx, y: origin.y + dy }, { x: origin.x + dx + 160, y: origin.y + dy + 100 }, { ...style, fill }, { label }));
    items.push(createElement("line", { x: origin.x + dx + 80, y: origin.y + dy + 50 }, { x: origin.x + 332, y: origin.y + 190 }, { ...style, stroke: ink }));
  }
  return items;
}
