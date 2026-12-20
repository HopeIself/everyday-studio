import unittest
from pricing import quote


class PricingTest(unittest.TestCase):
    def test_known_total(self):
        self.assertEqual(quote(365, 2), 730)

    def test_invalid_quantity(self):
        with self.assertRaises(ValueError):
            quote(100, 0)

    def test_no_floats(self):
        with self.assertRaises(TypeError):
            quote(3.65, 1)
