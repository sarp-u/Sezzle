export type BinaryOperation = "add" | "subtract" | "multiply" | "divide" | "power";

export type UnaryOperation = "sqrt" | "percent";

export type Operation = BinaryOperation | UnaryOperation;

export type CalculationRequest =
  | { operation: Operation; operands: number[] }
  | { operations: BinaryOperation[]; operands: number[] };

export interface CalculationResponse {
  result: number;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export interface CalculatorApi {
  calculate(request: CalculationRequest, options?: RequestOptions): Promise<number>;
}

export interface CalculatorApiOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_BASE_URL = "/api";

export class CalculatorApiError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(
    message: string,
    options: { code?: string; status?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "CalculatorApiError";
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.status = options.status;
  }
}

export function createCalculatorApi(options: CalculatorApiOptions = {}): CalculatorApi {
  const configuredBaseUrl =
    options.baseUrl || import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL;
  const baseUrl = configuredBaseUrl.replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    async calculate(request, { signal } = {}) {
      let response: Response;

      try {
        response = await fetchImpl(`${baseUrl}/calculate`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          signal,
        });
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }

        throw new CalculatorApiError(
          "Unable to reach the calculator service. Check that the API is running and reachable.",
          { code: "NETWORK_ERROR", cause: error },
        );
      }

      const body: unknown = await readJson(response);

      if (!response.ok) {
        const apiError = isApiErrorBody(body) ? body.error : undefined;

        throw new CalculatorApiError(
          apiError?.message ?? `The calculation service responded with status ${response.status}.`,
          {
            code: apiError?.code ?? "HTTP_ERROR",
            status: response.status,
          },
        );
      }

      if (!isCalculationResponse(body)) {
        throw new CalculatorApiError(
          "The calculation service returned an unexpected response.",
          { code: "INVALID_RESPONSE", status: response.status },
        );
      }

      return body.result;
    },
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isCalculationResponse(value: unknown): value is CalculationResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const { result } = value as Record<string, unknown>;
  return typeof result === "number" && Number.isFinite(result);
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === "object" && value !== null && "error" in value;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

/** Shared instance used by the application. */
export const calculatorApi = createCalculatorApi();
