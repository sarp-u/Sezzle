import { useCallback, useEffect, useRef, useState } from "react";
import type { CalculatorApi } from "../api/calculatorApi";
import {
  completePlan,
  failPlan,
  initialCalculatorState,
  reduce,
  type CalculationPlan,
  type CalculatorAction,
  type CalculatorState,
} from "../calculator/engine";

export interface UseCalculatorResult {
  state: CalculatorState;
  dispatch: (action: CalculatorAction) => void;
  isCalculating: boolean;
}

/**
 * Owns calculator state and executes API plans produced by the pure reducer.
 */
export function useCalculator(api: CalculatorApi): UseCalculatorResult {
  const [state, setState] = useState<CalculatorState>(initialCalculatorState);
  const stateRef = useRef(state);
  const busyRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const apiRef = useRef(api);

  useEffect(() => {
    apiRef.current = api;
  }, [api]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const commit = useCallback(
    (updater: (current: CalculatorState) => CalculatorState) => {
      const next = updater(stateRef.current);
      stateRef.current = next;
      setState(next);
    },
    [],
  );

  const runPlan = useCallback(
    async (plan: CalculationPlan) => {
      const controller = new AbortController();
      const apiClient = apiRef.current;
      abortRef.current = controller;

      try {
        const { operands } = plan;
        const [operation] = plan.operations;
        if (operation === undefined) {
          throw new Error("The expression has no operations.");
        }

        const request = plan.kind === "chain" && plan.operations.length > 1
          ? { operations: plan.operations, operands }
          : { operation, operands };
        const result = await apiClient.calculate(request, { signal: controller.signal });

        commit((current) => completePlan(current, plan, result));
      } catch (error) {
        if (isAbortError(error)) {
          return;
        }

        commit((current) =>
          failPlan(
            current,
            error instanceof Error && error.message
              ? error.message
              : "Something went wrong. Please try again.",
          ),
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }

        busyRef.current = false;
      }
    },
    [commit],
  );

  const dispatch = useCallback(
    (action: CalculatorAction) => {
      if (busyRef.current) {
        return;
      }

      const outcome = reduce(stateRef.current, action);

      if (outcome.plan) {
        busyRef.current = true;
      }

      commit(() => outcome.state);

      if (outcome.plan) {
        void runPlan(outcome.plan);
      }
    },
    [commit, runPlan],
  );

  return {
    state,
    dispatch,
    isCalculating: state.status === "calculating",
  };
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}
