app_name = "dms"
app_title = "DMS"
app_publisher = "Trojan Technologies"
app_description = "DMS"
app_email = "dev3@trojanitsolutions.com"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
add_to_apps_screen = [
	{
		"name": "dms",
		"route": "/dms",
	}
]
fixtures = [
    {
        "dt": "Workspace",
        "filters": [["name", "in", ["Store Keeper", "Sales Representative","Delivery Partner"]]],
    },
    {
        "dt": "Role",
        "filters": [["name", "in", ["Delivery Partner","Sales Rep"]]]
    },
    {
        "dt": "Workflow",
        "filters": [["name", "in", ["Quotation Workflow"]]],
    },
    {
        "dt": "Print Format",
        "filters": [["name", "in", ["CIB Standard"]]],
    },
]

after_install = ["dms.customisation.warehouse.create_custom_fields", "dms.overrides.inventory_dimension.create_sales_order_dimension_fields", "dms.setup.navbar.add_overview_navbar_item"]
after_uninstall = ["dms.customisation.warehouse.delete_custom_fields", "dms.setup.navbar.remove_overview_navbar_item"]
after_migrate = ["dms.customisation.warehouse.create_custom_fields", "dms.overrides.inventory_dimension.create_sales_order_dimension_fields", "dms.setup.navbar.add_overview_navbar_item"]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/dms/css/dms.css"
app_include_js = "desk_overview.bundle.js"

# include js, css files in header of web template
# web_include_css = "/assets/dms/css/dms.css"
# web_include_js = "/assets/dms/js/dms.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "dms/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
doctype_js = {
	"Sales Invoice": ["public/js/item_stock_hover.js", "public/js/sales_invoice.js"],
	"Sales Order": ["public/js/item_stock_hover.js", "public/js/sales_order.js"],
	"Delivery Note": ["public/js/item_stock_hover.js", "public/js/delivery_note.js"],
	"Inventory Dimension": "public/js/inventory_dimension.js",
}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "dms/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# automatically load and sync documents of this doctype from downstream apps
# importable_doctypes = [doctype_1]

# Jinja
# ----------

# add methods and filters to jinja environment
jinja = {
	"methods": ["dms.print_helpers.get_item_attachments"],
}

# Installation
# ------------

# before_install = "dms.install.before_install"
# after_install = "dms.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "dms.uninstall.before_uninstall"
# after_uninstall = "dms.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "dms.utils.before_app_install"
# after_app_install = "dms.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "dms.utils.before_app_uninstall"
# after_app_uninstall = "dms.utils.after_app_uninstall"

# Build
# ------------------
# To hook into the build process

# after_build = "dms.build.after_build"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "dms.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# Document Events
# ---------------
# Hook on document methods and events

doc_events = {
	"Item": {
		"on_update": "dms.api.item_image_cache.queue_on_item_update",
	},
	"Sales Order": {
		"validate": [
			"dms.api.sales.validate_sales_order_max_discount",
			"dms.api.sales.validate_sales_order_stock",
		],
		"on_submit": [
			"dms.automation.dn_si_auto_create.create_draft_si_from_so",
			"dms.automation.advance_payment.link_advance_to_sales_order",
		],
		"on_cancel": "dms.automation.advance_payment.delete_draft_advance_payment",
		"on_trash": "dms.automation.advance_payment.delete_draft_advance_payment",
	},
	"Delivery Note": {
		"before_insert": "dms.automation.dn_duplicate_guard.validate_dn",
		"on_submit": "dms.automation.dn_si_auto_create.sync_si_on_dn_submit",
	},
	"Sales Invoice": {
		"before_insert": "dms.automation.si_duplicate_guard.validate_duplicate_si",
		"before_submit": "dms.automation.si_attachment_guard.validate_attachment",
	},
}

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"dms.tasks.all"
# 	],
# 	"daily": [
# 		"dms.tasks.daily"
# 	],
# 	"hourly": [
# 		"dms.tasks.hourly"
# 	],
# 	"weekly": [
# 		"dms.tasks.weekly"
# 	],
# 	"monthly": [
# 		"dms.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "dms.install.before_tests"

# Extend DocType Class
# ------------------------------
#
# Specify custom mixins to extend the standard doctype controller.
# extend_doctype_class = {
# 	"Task": "dms.custom.task.CustomTaskMixin"
# }

# Overriding Methods
# ------------------------------
#
override_doctype_class = {
	"Inventory Dimension": "dms.overrides.inventory_dimension.CustomInventoryDimension",
	"Sales Order": "dms.overrides.sales_order.CustomSalesOrder",
}

# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "dms.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "dms.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
before_request = ["dms.auth.set_csrf_cookie"]
# after_request = ["dms.utils.after_request"]

# Job Events
# ----------
# before_job = ["dms.utils.before_job"]
# after_job = ["dms.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"dms.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []

# Load the frontend on every path under /dms
website_route_rules = [
	{"from_route": "/dms/<path:app_path>", "to_route": "dms"},
]
