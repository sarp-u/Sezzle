import math
from dataclasses import dataclass
from typing import Any


ARITIES = {
    "add": 2,
    "subtract": 2,
    "multiply": 2,
    "divide": 2,
    "power": 2,
    "sqrt": 1,
    "percent": 1,
}

PRECEDENCE = {"add": 1, "subtract": 1, "multiply": 2, "divide": 2, "power": 3}


@dataclass
class CalculatorError(Exception):
    code: str
    message: str

    def __str__(self) -> str:
        return self.message


def calculate(payload: Any) -> float:
    """Validate a JSON request and return a finite, display-friendly result."""
    if not isinstance(payload, dict):
        raise CalculatorError("INVALID_REQUEST", "Provide a JSON object with an operation or operation list and operands.")

    operands = payload.get("operands")
    if "operations" in payload:
        return round(_calculate_chain(payload["operations"], operands), 6)

    operation = payload.get("operation")
    if not isinstance(operation, str) or operation not in ARITIES:
        raise CalculatorError("INVALID_REQUEST", "Choose a supported calculator operation.")

    if not isinstance(operands, list) or len(operands) != ARITIES[operation]:
        raise CalculatorError(
            "INVALID_REQUEST",
            f"{operation} requires exactly {ARITIES[operation]} operand(s).",
        )

    return round(_apply(operation, *_numbers(operands)), 6)


def _numbers(operands: list) -> list:
    numbers = []
    for operand in operands:
        if isinstance(operand, bool) or not isinstance(operand, (int, float)):
            raise CalculatorError("INVALID_OPERAND", "Operands must be finite numbers.")
        try:
            number = float(operand)
        except OverflowError as exc:
            raise CalculatorError("INVALID_OPERAND", "Operands must be finite numbers.") from exc
        if not math.isfinite(number):
            raise CalculatorError("INVALID_OPERAND", "Operands must be finite numbers.")
        numbers.append(number)
    return numbers


def _calculate_chain(operations: Any, operands: Any) -> float:
    if not isinstance(operations, list) or not operations or any(
        not isinstance(operation, str) or operation not in PRECEDENCE for operation in operations
    ):
        raise CalculatorError("INVALID_REQUEST", "Provide a list of supported binary operations.")
    if not isinstance(operands, list) or len(operands) != len(operations) + 1:
        raise CalculatorError("INVALID_REQUEST", "Provide exactly one more operand than operation.")

    numbers = _numbers(operands)
    values = [numbers[0]]
    pending = []

    def apply_pending() -> None:
        right = values.pop()
        left = values.pop()
        values.append(_apply(pending.pop(), left, right))

    for index, operation in enumerate(operations, start=1):
        # Equal precedence runs left to right, except for powers.
        while pending and (
            PRECEDENCE[pending[-1]] > PRECEDENCE[operation]
            or (pending[-1] != "power" and PRECEDENCE[pending[-1]] == PRECEDENCE[operation])
        ):
            apply_pending()
        pending.append(operation)
        values.append(numbers[index])

    while pending:
        apply_pending()
    return values[0]


def _apply(operation: str, a: float, b: float = None) -> float:

    if operation == "divide" and b == 0:
        raise CalculatorError("DIVISION_BY_ZERO", "Cannot divide by zero.")
    if operation == "sqrt" and a < 0:
        raise CalculatorError("NEGATIVE_SQUARE_ROOT", "Cannot take the square root of a negative number.")
    if operation == "power" and a == 0 and b < 0:
        raise CalculatorError("DIVISION_BY_ZERO", "Cannot raise zero to a negative power.")

    try:
        if operation == "add":
            result = a + b
        elif operation == "subtract":
            result = a - b
        elif operation == "multiply":
            result = a * b
        elif operation == "divide":
            result = a / b
        elif operation == "power":
            result = a ** b
        elif operation == "sqrt":
            result = math.sqrt(a)
        else:
            result = a / 100
    except OverflowError as exc:
        raise CalculatorError("NON_FINITE_RESULT", "The result is too large to display.") from exc

    if isinstance(result, complex):
        raise CalculatorError("INVALID_REQUEST", "This operation has no real-number result.")
    if not math.isfinite(result):
        raise CalculatorError("NON_FINITE_RESULT", "The result is too large to display.")

    return result
