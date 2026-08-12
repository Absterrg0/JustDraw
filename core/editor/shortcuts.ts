import type { Tool } from "./types";

const TOOL_SHORTCUTS: Record<string, Tool> = {
  v: "select",
  h: "hand",
  r: "rectangle",
  o: "ellipse",
  d: "diamond",
  a: "arrow",
  l: "line",
  p: "freehand",
  t: "text",
  n: "note",
  e: "eraser",
};

/** Returns the direct drawing tool for a single-key shortcut, if one exists. */
export function toolForShortcut(key: string): Tool | null {
  return TOOL_SHORTCUTS[key.toLowerCase()] ?? null;
}

/** Supports both browser key encodings for the familiar Shift + / shortcut. */
export function isHelpShortcut(key: string, shiftKey = false): boolean {
  return key === "?" || (key === "/" && shiftKey);
}
