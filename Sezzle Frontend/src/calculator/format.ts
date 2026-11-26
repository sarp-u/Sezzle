/**
 * Formats a numeric result for the calculator display.
 *
 * The API is responsible for numeric precision; this function only keeps very
 * large and very small values readable and normalises negative zero.
 */
export function formatValue(value: number): string {
  if (!Number.isFinite(value)) {
    return "Error";
  }

  if (value === 0) {
    return "0";
  }

  const magnitude = Math.abs(value);

  if (magnitude >= 1e15 || magnitude < 1e-9) {
    return trimExponential(value.toExponential(6));
  }

  return String(value);
}

function trimExponential(value: string): string {
  return value.replace(/\.?0+e/, "e");
}
