import frappe
from frappe import _


def attachment_required():
	return bool(
		frappe.db.get_single_value("Sales Management Settings", "attachment_required_for_sales_invoice")
	)


def has_attachment(name):
	return bool(frappe.db.exists("File", {"attached_to_doctype": "Sales Invoice", "attached_to_name": name}))


def validate_attachment(doc, method=None):
	"""Sales Invoice.before_submit → block submit without an attachment when the setting is on."""
	if attachment_required() and not has_attachment(doc.name):
		frappe.throw(
			_("Attach at least one file to this Sales Invoice before you submit it."),
			title=_("Attachment Required"),
		)
