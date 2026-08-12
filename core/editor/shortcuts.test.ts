import { describe, expect, it } from "vitest";
import { isHelpShortcut, shortcutForTool, toolForShortcut } from "./shortcuts";

describe("editor shortcuts", () => {
  it("keeps the familiar direct tool keys", () => {
    expect(toolForShortcut("V")).toBe("select");
    expect(toolForShortcut("r")).toBe("rectangle");
    expect(toolForShortcut("O")).toBe("ellipse");
    expect(toolForShortcut("a")).toBe("arrow");
    expect(toolForShortcut("T")).toBe("text");
    expect(toolForShortcut("n")).toBe("note");
    expect(toolForShortcut("E")).toBe("eraser");
  });

  it("does not turn unrelated keys into drawing commands", () => {
    expect(toolForShortcut("q")).toBeNull();
    expect(toolForShortcut("/")).toBeNull();
    expect(isHelpShortcut("?")).toBe(true);
    expect(isHelpShortcut("/", true)).toBe(true);
    expect(isHelpShortcut("/")).toBe(false);
  });

  it("uses the same metadata for keycaps and the selected-tool coach", () => {
    expect(shortcutForTool("rectangle")).toMatchObject({ key: "R", label: "Rectangle", coach: "Drag on the canvas to draw." });
    expect(shortcutForTool("text")).toMatchObject({ key: "T", coach: "Click the canvas to add text." });
    expect(shortcutForTool("library")).toBeNull();
  });
});
