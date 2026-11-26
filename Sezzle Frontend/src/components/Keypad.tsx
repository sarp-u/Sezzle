import type { CalculatorAction } from "../calculator/engine";

interface KeypadProps {
  dispatch: (action: CalculatorAction) => void;
  disabled: boolean;
}

type KeyVariant = "digit" | "operator" | "utility" | "danger" | "accent";

interface KeyDefinition {
  label: string;
  ariaLabel: string;
  action: CalculatorAction;
  variant: KeyVariant;
  wide?: boolean;
}

const KEYS: KeyDefinition[] = [
  { label: "AC", ariaLabel: "Clear all", action: { type: "clear" }, variant: "danger" },
  { label: "⌫", ariaLabel: "Backspace", action: { type: "backspace" }, variant: "utility" },
  {
    label: "√",
    ariaLabel: "Square root",
    action: { type: "unary", operation: "sqrt" },
    variant: "utility",
  },
  {
    label: "%",
    ariaLabel: "Percent",
    action: { type: "unary", operation: "percent" },
    variant: "utility",
  },

  { label: "7", ariaLabel: "7", action: { type: "digit", digit: "7" }, variant: "digit" },
  { label: "8", ariaLabel: "8", action: { type: "digit", digit: "8" }, variant: "digit" },
  { label: "9", ariaLabel: "9", action: { type: "digit", digit: "9" }, variant: "digit" },
  {
    label: "÷",
    ariaLabel: "Divide",
    action: { type: "binary", operator: "divide" },
    variant: "operator",
  },

  { label: "4", ariaLabel: "4", action: { type: "digit", digit: "4" }, variant: "digit" },
  { label: "5", ariaLabel: "5", action: { type: "digit", digit: "5" }, variant: "digit" },
  { label: "6", ariaLabel: "6", action: { type: "digit", digit: "6" }, variant: "digit" },
  {
    label: "×",
    ariaLabel: "Multiply",
    action: { type: "binary", operator: "multiply" },
    variant: "operator",
  },

  { label: "1", ariaLabel: "1", action: { type: "digit", digit: "1" }, variant: "digit" },
  { label: "2", ariaLabel: "2", action: { type: "digit", digit: "2" }, variant: "digit" },
  { label: "3", ariaLabel: "3", action: { type: "digit", digit: "3" }, variant: "digit" },
  {
    label: "−",
    ariaLabel: "Subtract",
    action: { type: "binary", operator: "subtract" },
    variant: "operator",
  },

  {
    label: "±",
    ariaLabel: "Toggle sign",
    action: { type: "toggle-sign" },
    variant: "utility",
  },
  { label: "0", ariaLabel: "0", action: { type: "digit", digit: "0" }, variant: "digit" },
  { label: ".", ariaLabel: "Decimal point", action: { type: "decimal" }, variant: "digit" },
  {
    label: "+",
    ariaLabel: "Add",
    action: { type: "binary", operator: "add" },
    variant: "operator",
  },

  {
    label: "xʸ",
    ariaLabel: "Exponentiation",
    action: { type: "binary", operator: "power" },
    variant: "utility",
  },
  {
    label: "=",
    ariaLabel: "Equals",
    action: { type: "equals" },
    variant: "accent",
    wide: true,
  },
];

export function Keypad({ dispatch, disabled }: KeypadProps) {
  return (
    <div className="keypad" role="group" aria-label="Calculator keypad">
      {KEYS.map((key) => (
        <button
          key={key.ariaLabel}
          type="button"
          className={`key key--${key.variant}${key.wide ? " key--wide" : ""}`}
          onClick={() => dispatch(key.action)}
          aria-label={key.ariaLabel}
          disabled={disabled}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
