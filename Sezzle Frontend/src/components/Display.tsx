interface DisplayProps {
  current: string;
  expression: string;
  showExpression: boolean;
  error: string | null;
  isCalculating: boolean;
}

export function Display({
  current,
  expression,
  showExpression,
  error,
  isCalculating,
}: DisplayProps) {
  return (
    <div className="display">
      <div className="display__topline">
        <span className="display__label">Result</span>
        <span
          className={`display__status${error ? " display__status--error" : ""}`}
          data-testid="status"
        >
          {isCalculating ? (
            <>
              <span className="display__pulse" aria-hidden="true" />
              Calculating…
            </>
          ) : error ? (
            "Error"
          ) : (
            "Ready"
          )}
        </span>
      </div>

      <div className="display__expression" data-testid="expression">
        {showExpression ? expression : "\u00A0"}
      </div>

      <div
        className={`display__value${error ? " display__value--error" : ""}`}
        data-testid="display"
        role={error ? "alert" : "status"}
        aria-live={error ? "assertive" : "polite"}
        aria-atomic="true"
      >
        {error ?? current}
      </div>
    </div>
  );
}
