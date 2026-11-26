import type { BinaryOperation, UnaryOperation } from "../api/calculatorApi";
import { formatValue } from "./format";

export const MAX_INPUT_LENGTH = 18;

export interface NumberToken {
  type: "number";
  value: number;
  text: string;
}

export interface OperatorToken {
  type: "operator";
  operator: BinaryOperation;
}

export type ExpressionToken = NumberToken | OperatorToken;

export type CalculatorStatus = "idle" | "calculating";

export interface CalculatorState {
  /** The number currently shown on the display. */
  current: string;
  /** Numbers and operators committed before the current operand. */
  tokens: ExpressionToken[];
  /** True right after an operator is pressed, before the next operand is typed. */
  awaitingOperand: boolean;
  /** True when `current` is a result; typing a digit then starts fresh. */
  justEvaluated: boolean;
  status: CalculatorStatus;
  error: string | null;
}

/** For a chain, operands outnumber operations by one. */
export type CalculationPlan =
  | { kind: "chain"; operations: BinaryOperation[]; operands: number[] }
  | { kind: "unary"; operations: [UnaryOperation]; operands: [number] };

export interface CommandOutcome {
  state: CalculatorState;
  plan?: CalculationPlan;
}

export type CalculatorAction =
  | { type: "digit"; digit: string }
  | { type: "decimal" }
  | { type: "toggle-sign" }
  | { type: "backspace" }
  | { type: "clear" }
  | { type: "binary"; operator: BinaryOperation }
  | { type: "unary"; operation: UnaryOperation }
  | { type: "equals" };

export const initialCalculatorState: CalculatorState = {
  current: "0",
  tokens: [],
  awaitingOperand: false,
  justEvaluated: false,
  status: "idle",
  error: null,
};

export const BINARY_SYMBOLS: Record<BinaryOperation, string> = {
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
  power: "^",
};

/**
 * Pure reducer for the calculator. Actions that need the API return a
 * `CalculationPlan`; the caller executes it and feeds the result back through
 * `completePlan` (or `failPlan`).
 */
export function reduce(state: CalculatorState, action: CalculatorAction): CommandOutcome {
  switch (action.type) {
    case "digit":
      return { state: inputDigit(state, action.digit) };
    case "decimal":
      return { state: inputDecimal(state) };
    case "toggle-sign":
      return { state: toggleSign(state) };
    case "backspace":
      return { state: backspace(state) };
    case "clear":
      return { state: clearAll(state) };
    case "binary":
      return { state: selectOperator(state, action.operator) };
    case "unary":
      return planUnary(state, action.operation);
    case "equals":
      return planEquals(state);
  }

  const unreachable: never = action;
  throw new Error(`Unhandled calculator action: ${JSON.stringify(unreachable)}`);
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (state.status === "calculating" || !/^\d$/.test(digit)) {
    return state;
  }

  const base = state.error ? recoverFromError(state) : state;

  if (base.justEvaluated) {
    return {
      ...base,
      current: digit,
      justEvaluated: false,
      awaitingOperand: false,
    };
  }

  if (base.awaitingOperand) {
    return { ...base, current: digit, awaitingOperand: false };
  }

  if (base.current.replace("-", "").length >= MAX_INPUT_LENGTH) {
    return base;
  }

  const current =
    base.current === "0"
      ? digit
      : base.current === "-0"
        ? `-${digit}`
        : `${base.current}${digit}`;

  return { ...base, current };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.status === "calculating") {
    return state;
  }

  const base = state.error ? recoverFromError(state) : state;

  if (base.justEvaluated || base.awaitingOperand) {
    return {
      ...base,
      current: "0.",
      justEvaluated: false,
      awaitingOperand: false,
    };
  }

  if (base.current.includes(".") || base.current.length >= MAX_INPUT_LENGTH) {
    return base;
  }

  return { ...base, current: `${base.current}.` };
}

export function toggleSign(state: CalculatorState): CalculatorState {
  if (state.status === "calculating") {
    return state;
  }

  const base = state.error ? recoverFromError(state) : state;

  if (base.awaitingOperand || base.current === "0") {
    return base;
  }

  const current = base.current.startsWith("-")
    ? base.current.slice(1)
    : `-${base.current}`;

  return { ...base, current };
}

export function backspace(state: CalculatorState): CalculatorState {
  if (state.status === "calculating") {
    return state;
  }

  const base = state.error ? recoverFromError(state) : state;

  if (base.awaitingOperand || base.justEvaluated) {
    return base;
  }

  const trimmed = base.current.slice(0, -1);
  const current = trimmed === "" || trimmed === "-" ? "0" : trimmed;

  return { ...base, current };
}

export function clearAll(state: CalculatorState): CalculatorState {
  if (state.status === "calculating") {
    return state;
  }

  return initialCalculatorState;
}

export function selectOperator(
  state: CalculatorState,
  operator: BinaryOperation,
): CalculatorState {
  if (state.status === "calculating" || state.error) {
    return state;
  }

  const value = Number(state.current);

  if (!Number.isFinite(value)) {
    return { ...state, error: "Enter a valid number first." };
  }

  if (state.awaitingOperand) {
    const tokens = [...state.tokens];
    const lastToken = tokens[tokens.length - 1];

    if (lastToken?.type === "operator") {
      tokens[tokens.length - 1] = { type: "operator", operator };
    }

    return { ...state, tokens, justEvaluated: false };
  }

  return {
    ...state,
    tokens: [
      ...state.tokens,
      { type: "number", value, text: state.current },
      { type: "operator", operator },
    ],
    awaitingOperand: true,
    justEvaluated: false,
    error: null,
  };
}

export function planUnary(
  state: CalculatorState,
  operation: UnaryOperation,
): CommandOutcome {
  if (state.status !== "idle" || state.error) {
    return { state };
  }

  if (state.awaitingOperand) {
    return {
      state: { ...state, error: "Enter a number before applying this operation." },
    };
  }

  const operand = Number(state.current);

  if (!Number.isFinite(operand)) {
    return { state: { ...state, error: "Enter a valid number first." } };
  }

  return {
    state: { ...state, status: "calculating", error: null },
    plan: {
      kind: "unary",
      operations: [operation],
      operands: [operand],
    },
  };
}

export function planEquals(state: CalculatorState): CommandOutcome {
  if (state.status !== "idle" || state.error) {
    return { state };
  }

  if (state.awaitingOperand) {
    return {
      state: { ...state, error: "Add a number to complete the expression." },
    };
  }

  const operations = state.tokens
    .filter((token): token is OperatorToken => token.type === "operator")
    .map((token) => token.operator);

  if (operations.length === 0) {
    return { state };
  }

  const committedOperands = state.tokens
    .filter((token): token is NumberToken => token.type === "number")
    .map((token) => token.value);

  const currentOperand = Number(state.current);

  if (!Number.isFinite(currentOperand)) {
    return { state: { ...state, error: "Enter a valid number first." } };
  }

  const operands = [...committedOperands, currentOperand];

  if (operands.length !== operations.length + 1) {
    return {
      state: { ...state, error: "This expression is incomplete. Clear it and try again." },
    };
  }

  return {
    state: { ...state, status: "calculating", error: null },
    plan: {
      kind: "chain",
      operations,
      operands,
    },
  };
}

export function completePlan(
  state: CalculatorState,
  plan: CalculationPlan,
  result: number,
): CalculatorState {
  if (!Number.isFinite(result)) {
    return failPlan(state, "The calculation produced a result that cannot be displayed.");
  }

  if (plan.kind === "unary") {
    return {
      ...state,
      current: formatValue(result),
      status: "idle",
      error: null,
      awaitingOperand: false,
      justEvaluated: true,
    };
  }

  return {
    ...state,
    current: formatValue(result),
    tokens: [],
    awaitingOperand: false,
    justEvaluated: true,
    status: "idle",
    error: null,
  };
}

export function failPlan(state: CalculatorState, message: string): CalculatorState {
  return { ...state, status: "idle", error: message };
}

/** A human-readable expression such as "12 + 7 × 3". */
export function expressionText(state: CalculatorState): string {
  const parts = state.tokens.map((token) =>
    token.type === "number" ? token.text : BINARY_SYMBOLS[token.operator],
  );

  if (!state.awaitingOperand) {
    parts.push(state.current);
  }

  return parts.join(" ");
}

/** After an error, typing continues the expression when one exists. */
function recoverFromError(state: CalculatorState): CalculatorState {
  if (state.tokens.length > 0) {
    return { ...state, error: null };
  }

  return initialCalculatorState;
}
