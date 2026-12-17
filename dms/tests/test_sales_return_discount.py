from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase

from dms.api import sales_invoice as api


class TestSalesReturnDiscount(IntegrationTestCase):
	def _scaled(self, rows, total=2774.5, discount=100, percentage=0):
		"""Discount left on a return of rows [(qty, rate)] after scaling."""
		return_doc = frappe.new_doc("Sales Invoice")
		return_doc.update({
			"return_against": "_T-RET-DISC", "discount_amount": -discount,
			"additional_discount_percentage": percentage,
		})
		for qty, rate in rows:
			return_doc.append("items", {"qty": -qty, "rate": rate})
		original = frappe._dict(total=total, discount_amount=discount)
		with patch.object(api.frappe.db, "get_value", return_value=original):
			api._scale_discount(return_doc)
		return return_doc.discount_amount

	def test_partial_return_keeps_its_share(self):
		self.assertEqual(self._scaled([(2, 18)]), -1.3)

	def test_full_return_keeps_the_full_discount(self):
		self.assertEqual(self._scaled([(1, 2000), (1, 774.5)]), -100)

	def test_percentage_discount_is_left_to_erpnext(self):
		self.assertEqual(self._scaled([(2, 18)], percentage=10), -100)

	def test_no_discount(self):
		self.assertEqual(self._scaled([(2, 18)], discount=0), 0)

	def test_zero_total_does_not_divide_by_zero(self):
		self.assertEqual(self._scaled([(2, 0)], total=0), 0)
