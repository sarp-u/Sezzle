import { useEffect } from "react";
import { calculatorApi, type CalculatorApi } from "../api/calculatorApi";
import { expressionText } from "../calculator/engine";
import { keyboardAction } from "../calculator/keyboard";
import { useCalculator } from "../hooks/useCalculator";
import { Display } from "./Display";
import { Keypad } from "./Keypad";

interface CalculatorProps {
  api?: CalculatorApi;
}

export function Calculator({ api = calculatorApi }: CalculatorProps) {
  const { state, dispatch, isCalculating } = useCalculator(api);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target;

      if (target instanceof HTMLElement) {
        const tagName = target.tagName;

        if (
          target.isContentEditable ||
          tagName === "INPUT" ||
          tagName === "TEXTAREA" ||
          tagName === "SELECT"
        ) {
          return;
        }

        // Let focused buttons and links handle Enter/Space natively so keyboard
        // and screen-reader users trigger the control they are focused on.
        if (
          target.closest("button, a, [role='button']") &&
          (event.key === "Enter" || event.key === " ")
        ) {
          return;
        }
      }

      const action = keyboardAction(event.key);

      if (!action) {
        return;
      }

      event.preventDefault();
      dispatch(action);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch]);

  return (
    <div className="calculator">
      <section className="calculator__card" aria-label="Calculator">
        <Display
          current={state.current}
          expression={expressionText(state)}
          showExpression={state.tokens.length > 0}
          error={state.error}
          isCalculating={isCalculating}
        />

        <Keypad dispatch={dispatch} disabled={isCalculating} />

        <p className="calculator__hint">
          Keyboard ready — <kbd>Enter</kbd> calculates, <kbd>Esc</kbd> clears.
        </p>
      </section>

    </div>
  );
}
