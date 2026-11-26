import { describe, expect, it, vi } from "vitest";
import {
  CalculatorApiError,
  createCalculatorApi,
  type CalculationRequest,
} from "./calculatorApi";

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function createFetchMock(response: Response) {
  return vi.fn<typeof fetch>().mockResolvedValue(response);
}

const request: CalculationRequest = { operation: "add", operands: [12, 3] };

describe("calculator API client", () => {
  it("posts a calculation and returns the result", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: 15 }));
    const api = createCalculatorApi({ baseUrl: "https://api.example.com/api", fetchImpl });

    await expect(api.calculate(request)).resolves.toBe(15);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith("https://api.example.com/api/calculate", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
      signal: undefined,
    });
  });

  it("normalises a trailing slash in the base URL", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: 3 }));
    const api = createCalculatorApi({ baseUrl: "https://api.example.com/api/", fetchImpl });

    await api.calculate({ operation: "sqrt", operands: [9] });

    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.example.com/api/calculate");
  });

  it("defaults to the relative /api base URL", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: 1 }));
    const api = createCalculatorApi({ fetchImpl });

    await api.calculate({ operation: "percent", operands: [100] });

    expect(fetchImpl.mock.calls[0]?.[0]).toBe("/api/calculate");
  });

  it("forwards an abort signal", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: 1 }));
    const api = createCalculatorApi({ fetchImpl });
    const controller = new AbortController();

    await api.calculate(request, { signal: controller.signal });

    expect(fetchImpl.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });

  it("turns an API error response into a CalculatorApiError", async () => {
    const fetchImpl = createFetchMock(
      jsonResponse(
        { error: { code: "DIVISION_BY_ZERO", message: "Cannot divide by zero." } },
        422,
      ),
    );
    const api = createCalculatorApi({ fetchImpl });

    const error = await api.calculate({ operation: "divide", operands: [1, 0] }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CalculatorApiError);
    expect(error).toMatchObject({
      name: "CalculatorApiError",
      code: "DIVISION_BY_ZERO",
      status: 422,
      message: "Cannot divide by zero.",
    });
  });

  it("falls back to a status message when the error body is missing", async () => {
    const fetchImpl = createFetchMock(jsonResponse({}, 500));
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toMatchObject({
      code: "HTTP_ERROR",
      status: 500,
      message: "The calculation service responded with status 500.",
    });
  });

  it("wraps network failures in a friendly error", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toMatchObject({
      name: "CalculatorApiError",
      code: "NETWORK_ERROR",
      message:
        "Unable to reach the calculator service. Check that the API is running and reachable.",
    });
  });

  it("rethrows abort errors untouched", async () => {
    const abortError = new DOMException("Aborted", "AbortError");
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(abortError);
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toBe(abortError);
  });

  it("rejects malformed success responses", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: "15" }));
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("rejects a non-finite result", async () => {
    const fetchImpl = createFetchMock(jsonResponse({ result: Number.POSITIVE_INFINITY }));
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("rejects a response that is not JSON", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("Unexpected token");
      },
    } as unknown as Response);
    const api = createCalculatorApi({ fetchImpl });

    await expect(api.calculate(request)).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });
});
