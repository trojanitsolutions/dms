from unittest.mock import patch

import frappe
from frappe.tests import IntegrationTestCase

from dms.api import sales_invoice as api

ITEM = "_T-DMS-RET-A1"
LONGER_ITEM = "_T-DMS-RET-A10"
CUSTOMER = "_T-DMS-RET-CUST"
OTHER_CUSTOMER = "_T-DMS-RET-CUST-2"


def _make_invoice(name, customer, items, posting_date="2026-01-10", docstatus=1, is_return=0):
	"""Insert only the rows the search reads; no accounting or stock setup is needed."""
	frappe.get_doc({
		"doctype": "Sales Invoice", "name": name, "customer": customer, "customer_name": f"{customer} Name",
		"posting_date": posting_date, "docstatus": docstatus, "is_return": is_return,
	}).db_insert()
	for idx, item in enumerate(items, 1):
		frappe.get_doc({
			"doctype": "Sales Invoice Item", "name": f"{name}-{idx}", "parent": name, "parenttype": "Sales Invoice",
			"parentfield": "items", "idx": idx, "item_code": item, "item_name": f"{item} Pen", "qty": 1,
		}).db_insert()


class TestSalesInvoiceSearch(IntegrationTestCase):
	def setUp(self):
		frappe.set_user("Administrator")
		self._set_settings("All", "All")
		_make_invoice("_T-RET-1", CUSTOMER, [ITEM])
		_make_invoice("_T-RET-2", CUSTOMER, [LONGER_ITEM], posting_date="2026-02-10")
		_make_invoice("_T-RET-3", OTHER_CUSTOMER, [ITEM, LONGER_ITEM], posting_date="2026-02-10")
		_make_invoice("_T-RET-4", CUSTOMER, [ITEM], docstatus=0)
		_make_invoice("_T-RET-5", CUSTOMER, [ITEM], is_return=1)

	def tearDown(self):
		frappe.db.rollback()

	def _set_settings(self, based_on, show):
		patcher = patch.object(api, "_invoice_settings", return_value=(based_on, show))
		patcher.start()
		self.addCleanup(patcher.stop)

	def _names(self, **kwargs):
		return {inv["name"] for inv in api.get_sales_invoices(**kwargs)["invoices"]}

	def _items(self, **kwargs):
		return {row["item_code"] for row in api.search_invoice_items(txt="_T-DMS-RET", **kwargs)}

	def test_item_matches_part_of_code_or_name(self):
		expected = {"_T-RET-1", "_T-RET-2", "_T-RET-3", "_T-RET-4"}
		self.assertEqual(self._names(item=ITEM), expected)
		self.assertEqual(self._names(item=f"{ITEM} Pen"), expected - {"_T-RET-2"})

	def test_exact_does_not_match_longer_ids(self):
		self.assertEqual(self._names(item=ITEM, exact=1, submitted_only=1), {"_T-RET-1", "_T-RET-3"})
		self.assertEqual(self._names(customer=CUSTOMER, exact=1, submitted_only=1), {"_T-RET-1", "_T-RET-2"})

	def test_all_filters_must_match(self):
		filters = {"customer": CUSTOMER, "item": ITEM, "exact": 1, "submitted_only": 1}
		self.assertEqual(self._names(**filters, from_date="2026-01-01", to_date="2026-01-31"), {"_T-RET-1"})
		self.assertEqual(self._names(**filters, from_date="2026-02-01"), set())

	def test_returns_tab_searches_returns_only(self):
		self.assertEqual(self._names(kind="returns", item=ITEM), {"_T-RET-5"})
		self.assertEqual(self._items(kind="returns"), {ITEM})

	def test_item_suggestions_follow_customer(self):
		_make_invoice("_T-RET-6", OTHER_CUSTOMER, ["_T-DMS-RET-B"])
		self.assertEqual(self._items(customer=CUSTOMER), {ITEM, LONGER_ITEM})
		self.assertIn("_T-DMS-RET-B", self._items())

	def test_submitted_only_suggestions_skip_drafts(self):
		_make_invoice("_T-RET-7", "_T-DMS-RET-DRAFT", ["_T-DMS-RET-C"], docstatus=0)
		self.assertIn("_T-DMS-RET-C", self._items())
		self.assertNotIn("_T-DMS-RET-C", self._items(submitted_only=1))
		self.assertEqual(len(api.search_invoice_customers(txt="_T-DMS-RET-DRAFT")), 1)
		self.assertEqual(api.search_invoice_customers(txt="_T-DMS-RET-DRAFT", submitted_only=1), [])

	def test_draft_mode_offers_nothing_to_return(self):
		self._set_settings("Draft", "All")
		self.assertEqual(self._names(item=ITEM, submitted_only=1), set())
		self.assertEqual(self._items(submitted_only=1), set())

	def test_individual_mode_limits_invoices_and_items(self):
		with patch.object(api, "_individual_invoice_names", return_value=["_T-RET-1"]):
			self.assertEqual(self._names(item=ITEM), {"_T-RET-1"})
			self.assertEqual(self._items(), {ITEM})
		with patch.object(api, "_individual_invoice_names", return_value=[]):
			self.assertEqual(self._items(), set())
