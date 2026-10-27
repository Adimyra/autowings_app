"""Autowings Naming Series was one record for the whole site; it is now one record per company.
The existing setup becomes the default company's record (same rows, same series)."""

import frappe
from frappe.utils import now

DT = "Autowings Naming Series"
OLD = "Autowings Naming Series"  # name the rows had while the doctype was single
TABLES = ("autowings_naming_series_configuration", "delivery_note", "job_card", "feedback")


def execute():
	company = frappe.defaults.get_global_default("company") or frappe.db.get_value("Company", {}, "name")
	if not company:
		return

	children = {f.fieldname: f.options for f in frappe.get_meta(DT).get_table_fields() if f.fieldname in TABLES}
	has_old_rows = any(frappe.db.exists(child, {"parent": OLD, "parenttype": DT}) for child in children.values())
	if not has_old_rows or frappe.db.exists(DT, company):
		return

	ts = now()
	frappe.db.sql(
		f"insert into `tab{DT}` (name, company, creation, modified, owner, modified_by, docstatus, idx) values (%s, %s, %s, %s, 'Administrator', 'Administrator', 0, 0)",
		(company, company, ts, ts),
	)
	for child in children.values():
		frappe.db.sql(f"update `tab{child}` set parent = %s where parent = %s and parenttype = %s", (company, OLD, DT))
	frappe.db.delete("Singles", {"doctype": DT})
	frappe.clear_cache(doctype=DT)
