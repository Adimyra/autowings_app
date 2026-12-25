import frappe
from frappe import _
from frappe.model.document import Document

from autowings_app.sub_status import engine


class SubStatusSettings(Document):
    def validate(self):
        self.validate_doctypes()
        self.add_starter_options()
        self.validate_options()

    def add_starter_options(self):
        """A document type added without any Sub Status starts with a ready set, so it works at once."""
        have = {row.document_type for row in self.options}
        for row in self.doctypes:
            if not row.enabled or row.document_type in have:
                continue
            statuses = engine.get_status_list(row.document_type, row.status_field)
            closed = [s.strip() for s in (row.closed_statuses or "").split(",") if s.strip()]
            starters = engine.starter_options(row.document_type, statuses, closed)
            for status, name in starters:
                self.append("options", {
                    "document_type": row.document_type, "doc_status": status, "sub_status": name, "is_active": 1
                })
            if starters:
                frappe.msgprint(
                    _("{0}: {1} starting Sub Statuses were added. Change, remove or add names as you like.").format(
                        frappe.bold(_(row.document_type)), len(starters)
                    ),
                    alert=True,
                )

    def validate_doctypes(self):
        seen = set()
        for row in self.doctypes:
            doctype = row.document_type
            if doctype in seen:
                frappe.throw(_("Documents row {0}: {1} is entered twice.").format(row.idx, frappe.bold(doctype)))
            seen.add(doctype)

            meta = frappe.get_meta(doctype)
            if meta.istable or meta.issingle or doctype in engine.OWN_DOCTYPES:
                frappe.throw(
                    _("Documents row {0}: {1} cannot carry a Sub Status (child table, single or settings document).")
                    .format(row.idx, frappe.bold(doctype))
                )

            row.status_field = (row.status_field or "").strip() or engine.guess_status_field(doctype)
            if not row.status_field or not meta.has_field(row.status_field):
                frappe.throw(
                    _("Documents row {0}: {1} has no field {2}. Please type the fieldname that holds its Status.")
                    .format(row.idx, frappe.bold(doctype), frappe.bold(row.status_field or "status"))
                )

            guessed = engine.guess_dashboard_fields(doctype)
            for fieldname in ("date_field", "party_field", "amount_field"):
                value = (row.get(fieldname) or "").strip() or guessed[fieldname]
                if value and value != "creation" and not meta.has_field(value):
                    frappe.throw(
                        _("Documents row {0}: {1} has no field {2}.").format(
                            row.idx, frappe.bold(doctype), frappe.bold(value)
                        )
                    )
                row.set(fieldname, value)

            statuses = engine.get_status_list(doctype, row.status_field)
            typed = [s.strip() for s in (row.closed_statuses or "").split(",") if s.strip()]
            # A name that is not a Status of this document (typed, or copied from the row above) means nothing
            closed = [s for s in typed if s in statuses] if statuses else typed
            if not closed and (row.is_new() or typed):
                closed = [s for s in statuses if s in engine.USUAL_CLOSED]
            row.closed_statuses = ", ".join(closed)
            if not row.stuck_days or row.stuck_days < 1:
                row.stuck_days = engine.DEFAULT_STUCK_DAYS

    def validate_options(self):
        # A row added and left empty is dropped instead of refusing the save
        kept = [row for row in self.options if (row.sub_status or "").strip()]
        if len(kept) != len(self.options):
            self.options = kept
            for idx, row in enumerate(self.options, start=1):
                row.idx = idx
        status_field = {row.document_type: row.status_field for row in self.doctypes}
        status_lists = {}
        seen = set()
        for row in self.options:
            doctype = row.document_type
            if doctype not in status_field:
                frappe.throw(
                    _("Sub Statuses row {0}: add {1} in the Documents table first.").format(
                        row.idx, frappe.bold(doctype)
                    )
                )
            row.sub_status = " ".join((row.sub_status or "").split())
            if not row.sub_status:
                frappe.throw(_("Sub Statuses row {0}: Sub Status cannot be blank.").format(row.idx))

            if doctype not in status_lists:
                status_lists[doctype] = engine.get_status_list(doctype, status_field[doctype])
            if row.doc_status not in status_lists[doctype]:
                frappe.throw(
                    _("Sub Statuses row {0}: {1} is not a Status of {2}. Its Statuses are: {3}").format(
                        row.idx, frappe.bold(row.doc_status), frappe.bold(doctype), ", ".join(status_lists[doctype])
                    )
                )

            key = (doctype, row.doc_status, row.sub_status.lower())
            if key in seen:
                frappe.throw(
                    _("Sub Statuses row {0}: {1} is entered twice for {2} > {3}.").format(
                        row.idx, frappe.bold(row.sub_status), doctype, row.doc_status
                    )
                )
            seen.add(key)

    def on_update(self):
        engine.clear_config()
        for row in self.doctypes:
            if row.enabled:
                engine.setup_custom_fields(row.document_type)
        engine.clear_config()
