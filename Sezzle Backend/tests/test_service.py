import math
import unittest

from calculator.service import CalculatorError, calculate


class CalculatorServiceTests(unittest.TestCase):
    def test_all_operations(self):
        examples = [
            ("add", [12, 3], 15),
            ("subtract", [12, 3], 9),
            ("multiply", [12, 3], 36),
            ("divide", [12, 3], 4),
            ("power", [2, 3], 8),
            ("sqrt", [9], 3),
            ("percent", [50], 0.5),
        ]
        for operation, operands, expected in examples:
            with self.subTest(operation=operation):
                self.assertEqual(calculate({"operation": operation, "operands": operands}), expected)

    def test_precision_and_negative_numbers(self):
        self.assertEqual(calculate({"operation": "add", "operands": [0.1, 0.2]}), 0.3)
        self.assertEqual(calculate({"operation": "power", "operands": [-2, 3]}), -8)

    def test_validation(self):
        cases = [
            ([], "INVALID_REQUEST"),
            ({"operations": ["sqrt"], "operands": [9, 1]}, "INVALID_REQUEST"),
            ({"operations": ["add", "multiply"], "operands": [1, 2]}, "INVALID_REQUEST"),
            ({"operations": ["add", "divide"], "operands": [1, 2, 0]}, "DIVISION_BY_ZERO"),
            ({"operation": "nope", "operands": [1, 2]}, "INVALID_REQUEST"),
            ({"operation": "add", "operands": [1]}, "INVALID_REQUEST"),
            ({"operation": "sqrt", "operands": [1, 2]}, "INVALID_REQUEST"),
            ({"operation": "add", "operands": [True, 2]}, "INVALID_OPERAND"),
            ({"operation": "add", "operands": ["1", 2]}, "INVALID_OPERAND"),
            ({"operation": "add", "operands": [math.inf, 2]}, "INVALID_OPERAND"),
            ({"operation": "add", "operands": [10 ** 400, 2]}, "INVALID_OPERAND"),
            ({"operation": "divide", "operands": [5, 0]}, "DIVISION_BY_ZERO"),
            ({"operation": "power", "operands": [0, -1]}, "DIVISION_BY_ZERO"),
            ({"operation": "sqrt", "operands": [-1]}, "NEGATIVE_SQUARE_ROOT"),
            ({"operation": "power", "operands": [-2, 0.5]}, "INVALID_REQUEST"),
            ({"operation": "multiply", "operands": [1e308, 2]}, "NON_FINITE_RESULT"),
            ({"operation": "power", "operands": [10, 1000]}, "NON_FINITE_RESULT"),
        ]
        for payload, code in cases:
            with self.subTest(payload=payload):
                with self.assertRaises(CalculatorError) as raised:
                    calculate(payload)
                self.assertEqual(raised.exception.code, code)
