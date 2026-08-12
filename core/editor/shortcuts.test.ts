import { describe, expect, it } from "vitest";
import { isHelpShortcut, toolForShortcut } from "./shortcuts";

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
});
