import { DEFAULT_STYLE, createElement } from "./model";
import type { SceneElement } from "./types";

const ink = "#1d1d1f";
const blue = "#e9edff";
const coral = "#fff0ed";
const lime = "#f1f7dd";

export function systemFlowTemplate(origin = { x: 160, y: 150 }): SceneElement[] {
  const style = { ...DEFAULT_STYLE, roughness: 1, fillStyle: "hachure" as const };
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
    items.push(createElement("note", { x: origin.x + dx, y: origin.y + dy }, { x: origin.x + dx + 160, y: origin.y + dy + 100 }, { ...style, fill, fillStyle: "solid" }, { label }));
    items.push(createElement("line", { x: origin.x + dx + 80, y: origin.y + dy + 50 }, { x: origin.x + 332, y: origin.y + 190 }, { ...style, stroke: ink }));
  }
  return items;
}

export function libraryPreset(key: string, center: { x: number; y: number }, fill = blue): SceneElement[] {
  const style = { ...DEFAULT_STYLE, roughness: 1, fill, fillStyle: "hachure" as const };
  const box = (label: string, x: number, y: number, iconKey?: string) => createElement(iconKey ? "icon" : "rectangle", { x, y }, { x: x + 150, y: y + 88 }, style, { label, iconKey });
  const arrow = (x1: number, y1: number, x2: number, y2: number) => createElement("arrow", { x: x1, y: y1 }, { x: x2, y: y2 }, { ...DEFAULT_STYLE, roughness: 1 });
  if (key === "service-cluster") {
    const hub = box("Gateway", center.x - 75, center.y - 44, "api");
    const a = box("Users", center.x - 300, center.y - 44, "user");
    const b = box("Worker", center.x + 150, center.y - 100, "server");
    const c = box("Storage", center.x + 150, center.y + 24, "database");
    return [a, hub, b, c, arrow(a.x + 160, a.y + 44, hub.x - 10, hub.y + 44), arrow(hub.x + 160, hub.y + 32, b.x - 10, b.y + 44), arrow(hub.x + 160, hub.y + 58, c.x - 10, c.y + 44)];
  }
  if (key === "client-pipeline") return systemFlowTemplate({ x: center.x - 335, y: center.y - 46 });
  if (key === "queue-pipeline") {
    const producer = box("Producer", center.x - 300, center.y - 44, "api"); const queue = box("Queue", center.x - 75, center.y - 44, "queue"); const worker = box("Worker", center.x + 150, center.y - 44, "server");
    return [producer, queue, worker, arrow(producer.x + 160, center.y, queue.x - 10, center.y), arrow(queue.x + 160, center.y, worker.x - 10, center.y)];
  }
  if (key === "user-journey") {
    const labels = ["Discover", "Try", "Adopt"];
    const nodes = labels.map((label, index) => createElement("note", { x: center.x - 270 + index * 195, y: center.y - 45 }, { x: center.x - 120 + index * 195, y: center.y + 45 }, { ...style, fill: [coral, blue, lime][index], fillStyle: "solid" }, { label }));
    return [...nodes, arrow(nodes[0].x + 158, center.y, nodes[1].x - 8, center.y), arrow(nodes[1].x + 158, center.y, nodes[2].x - 8, center.y)];
  }
  if (key === "callout") {
    const note = createElement("note", { x: center.x - 180, y: center.y - 100 }, { x: center.x + 60, y: center.y + 20 }, { ...style, fill: "#fff2a8", fillStyle: "solid" }, { label: "A useful detail" });
    return [note, arrow(center.x + 45, center.y + 25, center.x + 180, center.y + 100)];
  }
  if (key === "cloud-boundary") {
    const boundary = createElement("rectangle", { x: center.x - 250, y: center.y - 150 }, { x: center.x + 250, y: center.y + 150 }, { ...style, fill: "transparent", strokeStyle: "dashed" }, { label: "Cloud boundary" });
    return [boundary, box("API", center.x - 180, center.y - 50, "api"), box("Database", center.x + 30, center.y - 50, "database")];
  }
  const kind = key === "decision" ? "diamond" : key === "process" ? "rectangle" : "icon";
  const labels: Record<string, string> = { api: "API", sparkles: "AI service", bot: "Assistant", lock: "Security", data: "Data", queue: "Queue", browser: "Browser", mobile: "Mobile", dashboard: "Dashboard", server: "Server", cloud: "Cloud", database: "Database", user: "Person", document: "Document", image: "Image", decision: "Decision", process: "Process" };
  return [createElement(kind, { x: center.x - 80, y: center.y - 55 }, { x: center.x + 80, y: center.y + 55 }, style, { label: labels[key] ?? key, iconKey: kind === "icon" ? key : undefined })];
}
