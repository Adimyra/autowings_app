"""Company-wise naming series.

Each company has its own "Autowings Naming Series" record (named after the company) holding its
Sale Types / Sub Sale Types with their series, Delivery Note types, Job Card types and feedback rules.
A new company starts from a copy of another company's setup with the company abbreviation added to
every prefix, so its documents number from 0001 in their own series.
"""

import re

import frappe
from frappe import _

SETTINGS = "Autowings Naming Series"

# child table -> (series field, doctype that uses the series)
SERIES_TABLES = {
	"autowings_naming_series_configuration": ("sales_naming_series", "Sales Invoice"),
	"delivery_note": ("delivery_note_naming_series", "Delivery Note"),
	"job_card": ("job_card_naming_series", "AW Job Card"),
}

GST_MAX_LENGTH = 16  # India Compliance: invoice numbers must be 16 characters or fewer


def default_company():
	return frappe.defaults.get_user_default("Company") or frappe.defaults.get_global_default("company")


def get_config(company=None):
	"""The naming setup for a company, or None when that company has not been configured yet."""
	company = company or default_company()
	if not company or not frappe.db.exists(SETTINGS, company):
		return None
	return frappe.get_cached_doc(SETTINGS, company)


def get_config_or_throw(company=None):
	company = company or default_company()
	config = get_config(company)
	if not config:
		frappe.throw(
			_("Naming series are not set up for company {0}. Open {1}, create one for this company (Copy from Company) and try again.").format(
				frappe.bold(company), frappe.bold(SETTINGS)
			),
			title=_("Naming series missing"),
		)
	return config


def series_owners(doctype):
	"""{series: company} for every series configured for this doctype, across all companies."""
	cache = frappe.local.cache.setdefault("aw_series_owners", {})
	if doctype not in cache:
		owners = {}
		for table, (field, dt) in SERIES_TABLES.items():
			if dt != doctype:
				continue
			child = frappe.get_meta(SETTINGS).get_field(table).options
			for row in frappe.get_all(child, filters={"parenttype": SETTINGS, "parentfield": table}, fields=["parent", field]):
				if row.get(field):
					owners.setdefault(row.get(field), row.parent)
		cache[doctype] = owners
	return cache[doctype]


def validate_series_company(doc, method=None):
	"""before_insert: a document may only use a series that belongs to its own company."""
	if doc.get("amended_from") or not doc.get("naming_series") or not doc.get("company"):
		return
	owner = series_owners(doc.doctype).get(doc.naming_series)
	if owner and owner != doc.company:
		frappe.throw(
			_("Series {0} belongs to {1}, but this {2} is for {3}. Choose the type again so the series of {3} is used.").format(
				frappe.bold(doc.naming_series), frappe.bold(owner), _(doc.doctype), frappe.bold(doc.company)
			),
			title=_("Wrong company series"),
		)


def company_series(series, abbr):
	"""Fresh prefix for another company: ".FY./VS/.####." -> ".FY.AR/VS/.####.", anything else -> "AR-..."."""
	if not series or not abbr:
		return series
	if series.startswith(".FY./"):
		return f".FY.{abbr}/{series[len('.FY./'):]}"
	return f"{abbr}-{series}"


def sample_name(series):
	"""Roughly how a series renders, to check length: ".FY.AR/VS/.####." -> "2627AR/VS/0001"."""
	out = series.replace(".FY.", "2627").replace(".YY.", "26").replace(".YYYY.", "2026").replace(".MM.", "01")
	out = re.sub(r"#+", lambda m: "0" * len(m.group(0)), out)
	return out.replace(".", "")


@frappe.whitelist()
def copy_from_company(source_company, target_company):
	"""Rows of another company's setup with prefixes changed for the target company (not saved)."""
	frappe.only_for("System Manager")
	source = get_config_or_throw(source_company)
	abbr = frappe.db.get_value("Company", target_company, "abbr")
	if not abbr:
		frappe.throw(_("Company {0} has no abbreviation.").format(target_company))

	out = {}
	for table, (field, _dt) in SERIES_TABLES.items():
		rows = []
		for row in source.get(table):
			d = {k: v for k, v in row.as_dict().items() if k not in ("name", "parent", "parentfield", "parenttype", "idx", "owner", "creation", "modified", "modified_by", "docstatus", "doctype")}
			d[field] = company_series(row.get(field), abbr)
			if "warehouse" in d:
				d["warehouse"] = None  # warehouses belong to a company: pick the new company's own
			rows.append(d)
		out[table] = rows
	out["feedback"] = [
		{k: v for k, v in row.as_dict().items() if k in ("feedback_type", "trigger_days", "sales_type")} for row in source.get("feedback")
	]
	return out


def validate_config(doc):
	"""Settings record: warehouses must belong to its company, GST invoice numbers must fit 16 characters."""
	for row in doc.get("delivery_note"):
		if row.warehouse and frappe.db.get_value("Warehouse", row.warehouse, "company") != doc.company:
			frappe.throw(_("Delivery Note row {0}: warehouse {1} does not belong to {2}.").format(row.idx, frappe.bold(row.warehouse), frappe.bold(doc.company)))
	for row in doc.get("autowings_naming_series_configuration"):
		if row.sales_naming_series and len(sample_name(row.sales_naming_series)) > GST_MAX_LENGTH:
			frappe.throw(
				_("Sales Invoice row {0}: series {1} gives numbers like {2} ({3} characters). GST allows at most {4}.").format(
					row.idx, frappe.bold(row.sales_naming_series), sample_name(row.sales_naming_series), len(sample_name(row.sales_naming_series)), GST_MAX_LENGTH
				)
			)


def add_series_to_doctypes(doc):
	"""Make every series of this setup selectable in its doctype's built-in naming series list."""
	from frappe.custom.doctype.property_setter.property_setter import make_property_setter

	wanted = {}
	for table, (field, dt) in SERIES_TABLES.items():
		for row in doc.get(table):
			if row.get(field):
				wanted.setdefault(dt, []).append(row.get(field))

	for dt, series in wanted.items():
		field = frappe.get_meta(dt).get_field("naming_series")
		if not field:
			continue
		current = [s for s in (field.options or "").split("\n") if s.strip()]
		missing = [s for s in dict.fromkeys(series) if s not in current]
		if missing:
			make_property_setter(dt, "naming_series", "options", "\n".join(current + missing), "Text", validate_fields_for_doctype=False)
			frappe.clear_cache(doctype=dt)
