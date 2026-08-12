import type { Tool } from "./types";

type ShortcutTool = Exclude<Tool, "library">;

export type ToolShortcut = {
  id: ShortcutTool;
  label: string;
  key: string;
  group: "navigate" | "draw" | "insert";
  coach: string;
};

/**
 * The single source of truth for the tool palette, its keyboard affordances,
 * and the small status coach shown after a tool is chosen.
 */
export const TOOL_SHORTCUTS: readonly ToolShortcut[] = [
  { id: "select", label: "Select", key: "V", group: "navigate", coach: "Click an item to select it, or drag to select an area." },
  { id: "hand", label: "Hand", key: "H", group: "navigate", coach: "Drag the canvas to pan around your board." },
  { id: "rectangle", label: "Rectangle", key: "R", group: "draw", coach: "Drag on the canvas to draw." },
  { id: "ellipse", label: "Ellipse", key: "O", group: "draw", coach: "Drag on the canvas to draw." },
  { id: "diamond", label: "Diamond", key: "D", group: "draw", coach: "Drag on the canvas to draw." },
  { id: "arrow", label: "Arrow", key: "A", group: "draw", coach: "Drag on the canvas to draw." },
  { id: "line", label: "Line", key: "L", group: "draw", coach: "Drag on the canvas to draw." },
  { id: "freehand", label: "Pencil", key: "P", group: "draw", coach: "Draw freely on the canvas." },
  { id: "text", label: "Text", key: "T", group: "insert", coach: "Click the canvas to add text." },
  { id: "note", label: "Note", key: "N", group: "insert", coach: "Click the canvas to add a note." },
  { id: "eraser", label: "Eraser", key: "E", group: "draw", coach: "Drag over marks you want to remove." },
];

const TOOLS_BY_KEY = new Map(TOOL_SHORTCUTS.map((tool) => [tool.key.toLowerCase(), tool]));
const TOOLS_BY_ID = new Map(TOOL_SHORTCUTS.map((tool) => [tool.id, tool]));

/** Returns the direct drawing tool for a single-key shortcut, if one exists. */
export function toolForShortcut(key: string): Tool | null {
  return TOOLS_BY_KEY.get(key.toLowerCase())?.id ?? null;
}

export function shortcutForTool(tool: Tool): ToolShortcut | null {
  return tool === "library" ? null : TOOLS_BY_ID.get(tool) ?? null;
}

/** Supports both browser key encodings for the familiar Shift + / shortcut. */
export function isHelpShortcut(key: string, shiftKey = false): boolean {
  return key === "?" || (key === "/" && shiftKey);
}
