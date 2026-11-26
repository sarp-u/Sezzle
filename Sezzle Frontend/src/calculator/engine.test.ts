import { describe, expect, it } from "vitest";
import {
  BINARY_SYMBOLS,
  MAX_INPUT_LENGTH,
  completePlan,
  expressionText,
  failPlan,
  initialCalculatorState,
  inputDigit,
  reduce,
  type CalculatorAction,
  type CalculatorState,
} from "./engine";

function run(...actions: CalculatorAction[]): CalculatorState {
  return actions.reduce((state, action) => reduce(state, action).state, initialCalculatorState);
}

const digit = (value: string): CalculatorAction => ({ type: "digit", digit: value });
const add: CalculatorAction = { type: "binary", operator: "add" };
const multiply: CalculatorAction = { type: "binary", operator: "multiply" };

describe("calculator engine", () => {
  describe("number entry", () => {
    it("starts at zero", () => {
      expect(initialCalculatorState.current).toBe("0");
    });

    it("appends digits and replaces a leading zero", () => {
      expect(run(digit("1"), digit("2"), digit("3")).current).toBe("123");
      expect(run(digit("0"), digit("5")).current).toBe("5");
      expect(run(digit("0"), digit("0")).current).toBe("0");
    });

    it("ignores non-digit input", () => {
      expect(inputDigit(initialCalculatorState, "a").current).toBe("0");
    });

    it("limits the length of the current operand", () => {
      const longNumber = "1".repeat(MAX_INPUT_LENGTH + 5);
      const state = [...longNumber].reduce((current, value) => inputDigit(current, value), initialCalculatorState);

      expect(state.current).toHaveLength(MAX_INPUT_LENGTH);
    });

    it("adds only one decimal point", () => {
      const state = run(digit("1"), { type: "decimal" }, { type: "decimal" }, digit("5"));
      expect(state.current).toBe("1.5");
    });

    it("starts a decimal with a leading zero", () => {
      expect(run({ type: "decimal" }, digit("5")).current).toBe("0.5");
    });

    it("toggles the sign and backspaces", () => {
      expect(run(digit("4"), digit("2"), { type: "toggle-sign" }).current).toBe("-42");
      expect(run(digit("4"), digit("2"), { type: "toggle-sign" }, { type: "toggle-sign" }).current).toBe("42");
      expect(run(digit("4"), digit("2"), { type: "backspace" }).current).toBe("4");
      expect(run(digit("4"), { type: "backspace" }).current).toBe("0");
    });

    it("does not allow a negative zero", () => {
      expect(run({ type: "toggle-sign" }).current).toBe("0");
    });

    it("replaces the current operand after an operator", () => {
      const state = run(digit("1"), digit("2"), add, digit("7"));

      expect(state.current).toBe("7");
      expect(state.awaitingOperand).toBe(false);
      expect(expressionText(state)).toBe("12 + 7");
    });
  });

  describe("operators", () => {
    it("commits the current operand and waits for the next one", () => {
      const state = run(digit("1"), digit("2"), add);

      expect(state.tokens).toEqual([
        { type: "number", value: 12, text: "12" },
        { type: "operator", operator: "add" },
      ]);
      expect(state.awaitingOperand).toBe(true);
      expect(expressionText(state)).toBe("12 +");
    });

    it("replaces the operator when no operand has been entered yet", () => {
      const state = run(digit("8"), add, multiply);

      expect(state.tokens).toEqual([
        { type: "number", value: 8, text: "8" },
        { type: "operator", operator: "multiply" },
      ]);
      expect(expressionText(state)).toBe("8 ×");
    });

    it("builds a chained expression", () => {
      const state = run(digit("1"), digit("2"), add, digit("7"), multiply, digit("3"));

      expect(expressionText(state)).toBe("12 + 7 × 3");
      expect(state.tokens).toHaveLength(4);
    });
  });

  describe("equals", () => {
    it("plans a chained calculation with operands in order", () => {
      const state = run(digit("1"), digit("2"), add, digit("7"), multiply, digit("3"));
      const outcome = reduce(state, { type: "equals" });

      expect(outcome.state.status).toBe("calculating");
      expect(outcome.plan).toEqual({
        kind: "chain",
        operations: ["add", "multiply"],
        operands: [12, 7, 3],
      });
    });

    it("completes a plan and marks the result", () => {
      const state = run(digit("1"), digit("2"), add, digit("7"), multiply, digit("3"));
      const outcome = reduce(state, { type: "equals" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const completed = completePlan(outcome.state, plan, 57);

      expect(completed.current).toBe("57");
      expect(completed.tokens).toEqual([]);
      expect(completed.awaitingOperand).toBe(false);
      expect(completed.justEvaluated).toBe(true);
      expect(completed.status).toBe("idle");
    });

    it("does nothing when there is no pending operation", () => {
      const outcome = reduce(run(digit("5")), { type: "equals" });

      expect(outcome.plan).toBeUndefined();
      expect(outcome.state.status).toBe("idle");
      expect(outcome.state.current).toBe("5");
    });

    it("asks for a missing operand", () => {
      const outcome = reduce(run(digit("7"), add), { type: "equals" });

      expect(outcome.plan).toBeUndefined();
      expect(outcome.state.error).toBe("Add a number to complete the expression.");
    });

    it("continues the expression after fixing an incomplete one", () => {
      const errored = reduce(run(digit("7"), add), { type: "equals" }).state;
      const fixed = inputDigit(errored, "5");

      expect(fixed.error).toBeNull();
      expect(expressionText(fixed)).toBe("7 + 5");
    });

    it("starts a new expression when a digit follows a result", () => {
      const completed = run(digit("2"), add, digit("3"));
      const outcome = reduce(completed, { type: "equals" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const result = completePlan(outcome.state, plan, 5);
      const next = inputDigit(result, "9");

      expect(next.current).toBe("9");
      expect(next.tokens).toEqual([]);
      expect(next.justEvaluated).toBe(false);
    });

    it("continues from a result when an operator follows", () => {
      const completed = run(digit("2"), add, digit("3"));
      const outcome = reduce(completed, { type: "equals" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const result = completePlan(outcome.state, plan, 5);
      const next = reduce(result, add).state;

      expect(next.tokens).toEqual([
        { type: "number", value: 5, text: "5" },
        { type: "operator", operator: "add" },
      ]);
    });

  });

  describe("unary operations", () => {
    it("plans a square root", () => {
      const outcome = reduce(run(digit("9")), { type: "unary", operation: "sqrt" });

      expect(outcome.plan).toEqual({
        kind: "unary",
        operations: ["sqrt"],
        operands: [9],
      });
      expect(outcome.state.status).toBe("calculating");
    });

    it("plans a percentage", () => {
      const outcome = reduce(run(digit("5"), digit("0")), { type: "unary", operation: "percent" });

      expect(outcome.plan?.operations).toEqual(["percent"]);
      expect(outcome.plan?.operands).toEqual([50]);
    });

    it("completes a unary operation", () => {
      const outcome = reduce(run(digit("9")), { type: "unary", operation: "sqrt" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const completed = completePlan(outcome.state, plan, 3);

      expect(completed.current).toBe("3");
      expect(completed.justEvaluated).toBe(true);
    });

    it("requires an operand before a unary operation", () => {
      const outcome = reduce(run(digit("4"), add), { type: "unary", operation: "sqrt" });

      expect(outcome.plan).toBeUndefined();
      expect(outcome.state.error).toBe("Enter a number before applying this operation.");
    });

    it("applies a unary operation to an operand inside an expression", () => {
      const state = run(digit("1"), digit("2"), add, digit("9"));
      const outcome = reduce(state, { type: "unary", operation: "sqrt" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const completed = completePlan(outcome.state, plan, 3);

      expect(expressionText(completed)).toBe("12 + 3");
      expect(completed.tokens).toHaveLength(2);
    });
  });

  describe("errors and reset", () => {
    it("surfaces a failed calculation and lets the user correct the operand", () => {
      const state = run(digit("8"), { type: "binary", operator: "divide" }, digit("0"));
      const outcome = reduce(state, { type: "equals" });
      const plan = outcome.plan;

      if (!plan) {
        throw new Error("Expected a calculation plan.");
      }

      const failed = failPlan(outcome.state, "Cannot divide by zero.");
      const corrected = inputDigit(failed, "5");

      expect(failed.error).toBe("Cannot divide by zero.");
      expect(corrected.error).toBeNull();
      expect(corrected.current).toBe("5");
      expect(expressionText(corrected)).toBe("8 ÷ 5");
    });

    it("resets the expression when cleared", () => {
      const state: CalculatorState = {
        ...initialCalculatorState,
        current: "12",
        tokens: [{ type: "number", value: 1, text: "1" }],
        error: "Something went wrong.",
      };

      const cleared = reduce(state, { type: "clear" }).state;

      expect(cleared).toEqual(initialCalculatorState);
    });

    it("ignores input while a calculation is in flight", () => {
      const state: CalculatorState = { ...initialCalculatorState, status: "calculating" };

      expect(inputDigit(state, "9")).toBe(state);
      expect(reduce(state, add).state).toBe(state);
    });
  });

  describe("display helpers", () => {
    it("renders operator symbols in expressions", () => {
      expect(BINARY_SYMBOLS.add).toBe("+");
      expect(BINARY_SYMBOLS.subtract).toBe("−");
      expect(BINARY_SYMBOLS.multiply).toBe("×");
      expect(BINARY_SYMBOLS.divide).toBe("÷");
      expect(BINARY_SYMBOLS.power).toBe("^");
    });

    it("shows the pending operator without a trailing operand", () => {
      expect(expressionText(run(digit("6"), { type: "binary", operator: "divide" }))).toBe("6 ÷");
    });
  });
});
