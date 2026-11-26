import { describe, expect, it } from "vitest";
import { keyboardAction } from "./keyboard";

describe("keyboard shortcuts", () => {
  it.each(["0", "1", "5", "9"])("maps the %s key to a digit", (key) => {
    expect(keyboardAction(key)).toEqual({ type: "digit", digit: key });
  });

  it.each([
    ["+", "add"],
    ["-", "subtract"],
    ["*", "multiply"],
    ["x", "multiply"],
    ["X", "multiply"],
    ["/", "divide"],
    ["^", "power"],
  ] as const)("maps %s to the %s operation", (key, operator) => {
    expect(keyboardAction(key)).toEqual({ type: "binary", operator });
  });

  it("maps arithmetic shortcuts", () => {
    expect(keyboardAction(".")).toEqual({ type: "decimal" });
    expect(keyboardAction("%")).toEqual({ type: "unary", operation: "percent" });
    expect(keyboardAction("s")).toEqual({ type: "unary", operation: "sqrt" });
    expect(keyboardAction("S")).toEqual({ type: "unary", operation: "sqrt" });
    expect(keyboardAction("Enter")).toEqual({ type: "equals" });
    expect(keyboardAction("=")).toEqual({ type: "equals" });
    expect(keyboardAction("Backspace")).toEqual({ type: "backspace" });
    expect(keyboardAction("Escape")).toEqual({ type: "clear" });
    expect(keyboardAction("Delete")).toEqual({ type: "clear" });
    expect(keyboardAction("c")).toEqual({ type: "clear" });
    expect(keyboardAction("C")).toEqual({ type: "clear" });
  });

  it("ignores unrelated keys", () => {
    expect(keyboardAction("a")).toBeNull();
    expect(keyboardAction("Tab")).toBeNull();
    expect(keyboardAction(" ")).toBeNull();
    expect(keyboardAction("ArrowUp")).toBeNull();
  });
});
