import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  CalculatorApiError,
  type CalculationRequest,
  type CalculatorApi,
} from "../api/calculatorApi";
import { Calculator } from "./Calculator";

interface FakeCalculatorApi extends CalculatorApi {
  calls: CalculationRequest[];
}

// These are canned API responses for UI tests, not arithmetic in the frontend.
const responses: Record<string, number> = {
  "add:12,3": 15,
  "multiply,add,divide:50,4,8,2": 204,
  "divide:8,5": 1.6,
  "add:7,5": 12,
  "sqrt:9": 3,
  "percent:50": 0.5,
  "multiply:6,7": 42,
  "add:42,8": 50,
};

function fakeApiResponse(request: CalculationRequest): number {
  const operation = "operation" in request ? request.operation : request.operations.join(",");
  if (operation === "divide" && request.operands[1] === 0) {
    throw new CalculatorApiError("Cannot divide by zero.", {
      code: "DIVISION_BY_ZERO",
      status: 422,
    });
  }

  const key = `${operation}:${request.operands.join(",")}`;
  const result = responses[key];

  if (result === undefined) {
    throw new Error(`No test response for ${key}`);
  }

  return result;
}

function createFakeApi(
  handler: (request: CalculationRequest) => number | Promise<number> = fakeApiResponse,
): FakeCalculatorApi {
  const calls: CalculationRequest[] = [];

  return {
    calls,
    calculate(request) {
      calls.push(request);
      return Promise.resolve().then(() => handler(request));
    },
  };
}

function setup(handler?: (request: CalculationRequest) => number | Promise<number>) {
  const user = userEvent.setup();
  const api = createFakeApi(handler);
  render(<Calculator api={api} />);
  return { user, api };
}

async function press(user: UserEvent, ...names: string[]) {
  for (const name of names) {
    await user.click(screen.getByRole("button", { name }));
  }
}

function display() {
  return screen.getByTestId("display");
}

describe("Calculator", () => {
  it("performs addition through the API", async () => {
    const { user, api } = setup();

    await press(user, "1", "2", "Add", "3");
    expect(screen.getByTestId("expression")).toHaveTextContent("12 + 3");

    await press(user, "Equals");

    await waitFor(() => expect(display()).toHaveTextContent("15"));
    expect(api.calls).toEqual([{ operation: "add", operands: [12, 3] }]);
    expect(screen.queryByRole("complementary", { name: "Calculation history" })).not.toBeInTheDocument();
  });

  it("sends the whole expression so the API can apply precedence", async () => {
    const { user, api } = setup();

    await user.keyboard("50*4+8/2{Enter}");

    await waitFor(() => expect(display()).toHaveTextContent("204"));
    expect(api.calls).toEqual([
      { operations: ["multiply", "add", "divide"], operands: [50, 4, 8, 2] },
    ]);
    expect(screen.queryByRole("complementary", { name: "Calculation history" })).not.toBeInTheDocument();
  });

  it("shows API errors and lets the user correct the expression", async () => {
    const { user, api } = setup();

    await press(user, "8", "Divide", "0", "Equals");

    expect(await screen.findByText("Cannot divide by zero.")).toBeInTheDocument();
    expect(screen.getByTestId("status")).toHaveTextContent("Error");

    await press(user, "5");
    expect(display()).toHaveTextContent("5");
    expect(screen.getByTestId("expression")).toHaveTextContent("8 ÷ 5");

    await press(user, "Equals");
    await waitFor(() => expect(display()).toHaveTextContent("1.6"));
    expect(api.calls.at(-1)).toEqual({ operation: "divide", operands: [8, 5] });
  });

  it("validates incomplete expressions before calling the API", async () => {
    const { user, api } = setup();

    await press(user, "7", "Add", "Equals");

    expect(
      await screen.findByText("Add a number to complete the expression."),
    ).toBeInTheDocument();
    expect(api.calls).toEqual([]);

    await press(user, "5", "Equals");
    await waitFor(() => expect(display()).toHaveTextContent("12"));
    expect(api.calls).toEqual([{ operation: "add", operands: [7, 5] }]);
  });

  it("supports square root and percentage", async () => {
    const { user, api } = setup();

    await press(user, "9", "Square root");
    await waitFor(() => expect(display()).toHaveTextContent("3"));

    await press(user, "Clear all", "5", "0", "Percent");
    await waitFor(() => expect(display()).toHaveTextContent("0.5"));

    expect(api.calls).toEqual([
      { operation: "sqrt", operands: [9] },
      { operation: "percent", operands: [50] },
    ]);
  });

  it("supports keyboard entry", async () => {
    const { user, api } = setup();

    await user.keyboard("12+3{Enter}");

    await waitFor(() => expect(display()).toHaveTextContent("15"));
    expect(api.calls).toEqual([{ operation: "add", operands: [12, 3] }]);

    await user.keyboard("{Escape}");
    expect(display()).toHaveTextContent("0");
    expect(screen.getByTestId("expression").textContent?.trim()).toBe("");
  });

  it("lets a focused button handle Enter natively", async () => {
    const { user, api } = setup();

    await press(user, "7", "Add");
    await user.keyboard("{Enter}");

    expect(api.calls).toEqual([]);
    expect(
      screen.queryByText("Add a number to complete the expression."),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("expression")).toHaveTextContent("7 +");
  });

  it("continues a calculation from the displayed result", async () => {
    const { user, api } = setup();

    await press(user, "6", "Multiply", "7", "Equals");
    await waitFor(() => expect(display()).toHaveTextContent("42"));

    await press(user, "Add", "8", "Equals");
    await waitFor(() => expect(display()).toHaveTextContent("50"));
    expect(api.calls.at(-1)).toEqual({ operation: "add", operands: [42, 8] });
  });

  it("disables the keypad while a calculation is pending", async () => {
    let resolveCalculation!: (value: number) => void;
    const pending = new Promise<number>((resolve) => {
      resolveCalculation = resolve;
    });
    const { user } = setup(() => pending);

    await press(user, "1", "Add", "2", "Equals");

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("Calculating…"));
    expect(screen.getByRole("button", { name: "3" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Clear all" })).toBeDisabled();

    await act(async () => {
      resolveCalculation(3);
    });

    await waitFor(() => expect(display()).toHaveTextContent("3"));
    expect(screen.getByRole("button", { name: "3" })).toBeEnabled();
  });

  it("does not call the API when equals is pressed on a single number", async () => {
    const { user, api } = setup();

    await press(user, "5", "Equals");

    expect(api.calls).toEqual([]);
    expect(display()).toHaveTextContent("5");
  });
});
