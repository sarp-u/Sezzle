import type { BinaryOperation } from "../api/calculatorApi";
import type { CalculatorAction } from "./engine";

const BINARY_KEYS: Record<string, BinaryOperation> = {
  "+": "add",
  "-": "subtract",
  "*": "multiply",
  x: "multiply",
  X: "multiply",
  "/": "divide",
  "^": "power",
};

/**
 * Maps a keyboard event key to a calculator action, or `null` when the key is
 * not a shortcut. Kept pure so the mapping can be unit tested.
 */
export function keyboardAction(key: string): CalculatorAction | null {
  if (/^\d$/.test(key)) {
    return { type: "digit", digit: key };
  }

  const binaryOperation = BINARY_KEYS[key];

  if (binaryOperation) {
    return { type: "binary", operator: binaryOperation };
  }

  switch (key) {
    case ".":
      return { type: "decimal" };
    case "%":
      return { type: "unary", operation: "percent" };
    case "s":
    case "S":
      return { type: "unary", operation: "sqrt" };
    case "Enter":
    case "=":
      return { type: "equals" };
    case "Backspace":
      return { type: "backspace" };
    case "Escape":
    case "Delete":
    case "c":
    case "C":
      return { type: "clear" };
    default:
      return null;
  }
}
