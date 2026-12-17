import frappe

from dms.api.sales_invoice import can_create_return


def get_context(context):
	context.no_cache = 1
	_require_return_access()
	context.full_name = frappe.db.get_value("User", frappe.session.user, "full_name") or frappe.session.user
	context.company_logo = _get_company_logo()


def _require_return_access():
	if frappe.session.user == "Guest":
		frappe.local.flags.redirect_location = "/sales-login"
		raise frappe.Redirect
	if not can_create_return():
		frappe.local.flags.redirect_location = "/sales-invoice"
		raise frappe.Redirect


def _get_company_logo():
	company = _get_default_company()
	if not company:
		return None
	logo = frappe.db.get_value("Company", company, "company_logos")
	return logo or None


def _get_default_company():
	company = frappe.defaults.get_user_default("company") or frappe.defaults.get_global_default("company")
	if not company:
		company = frappe.db.get_single_value("Global Defaults", "default_company")
	return company or ""
