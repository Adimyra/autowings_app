"""
Sub Status, for any document type.

A Sub Status is a step under the Status of a document ("where is this stuck and why").
Which document types carry it, and which names can be picked under which Status, is
kept in Sub Status Settings. Nothing in this file is tied to one document type.

On the document we keep the Sub Status, a Reason, and a stamp (who / when / update type).
Every change is also written to Sub Status Log, so the full history is kept.

A Sub Status always belongs to the Status it was picked under. When the Status changes,
by any route, the Sub Status and Reason are cleared and that is logged too.
"""

import functools
import json

import frappe
from frappe import _
from frappe.utils import cint, flt, get_datetime, get_fullname, getdate, now_datetime

SUB = "custom_sub_status"
REASON = "custom_sub_status_reason"
UPDATED_BY = "custom_sub_status_updated_by"
UPDATED_ON = "custom_sub_status_updated_on"
LAST_ACTION = "custom_sub_status_last_action"
FOR_STATUS = "custom_sub_status_for_status"

STAMP_FIELDS = (UPDATED_BY, UPDATED_ON, LAST_ACTION, FOR_STATUS)
ALL_FIELDS = (SUB, REASON, *STAMP_FIELDS)

ACTION_SET = "Set"
ACTION_CHANGED = "Changed"
ACTION_REASON = "Reason Updated"
ACTION_CLEARED = "Cleared"
ACTION_STATUS_CHANGED = "Cleared (Status Changed)"

SETTINGS = "Sub Status Settings"
LOG = "Sub Status Log"
OWN_DOCTYPES = (SETTINGS, LOG, "Sub Status Doctype", "Sub Status Option")
CACHE_KEY = "sub_status_config"

NO_SUB_STATUS = "__none__"
ANY_SUB_STATUS = "__any__"
DEFAULT_STUCK_DAYS = 3
# Used to pre-fill "Finished Statuses" for a newly added document type
USUAL_CLOSED = ("Completed", "Closed", "Close", "Cancelled", "Paid", "Delivered", "Converted", "Lost")

# Starting names. A document type added in Sub Status Settings without any Sub Status
# gets these by itself (only for the Statuses it really has); the customer edits them after.
DEFAULTS = {
    "Sales Invoice": {
        "Draft": ["Details pending", "Price confirmation pending", "Approval pending"],
        "Unpaid": ["Payment follow-up", "Customer promised to pay", "Finance / loan disbursement pending"],
        "Partly Paid": ["Balance follow-up", "Customer promised to pay"],
        "Overdue": ["Reminder sent", "Customer not reachable", "Payment dispute"],
    },
    "Sales Order": {
        "Draft": ["Customer details pending", "Price confirmation pending", "Payment pending"],
        "On Hold": ["Customer asked to wait", "Stock not available", "Payment dispute"],
        "To Deliver and Bill": ["Picking in progress", "Waiting for supplier stock", "Packed - pickup pending"],
        "To Deliver": ["Picking in progress", "Waiting for supplier stock"],
        "To Bill": ["Invoice pending"],
    },
    "Delivery Note": {
        "Draft": ["Vehicle allocation pending", "Documents pending", "Payment confirmation pending"],
        "To Bill": ["Invoice pending"],
    },
    "Purchase Order": {
        "Draft": ["Approval pending", "Price confirmation pending"],
        "To Receive and Bill": ["Supplier dispatch pending", "In transit", "Partly received"],
        "To Receive": ["Supplier dispatch pending", "In transit"],
        "To Bill": ["Supplier invoice pending"],
    },
    "AW Job Card": {
        "Open": [
            "Waiting for parts",
            "Work in progress",
            "Waiting for customer approval",
            "Waiting for technician",
            "Washing pending",
        ],
        "Ready to Deliver": ["Customer informed", "Payment pending", "Invoice pending"],
    }
}


# For a document type that has no list above: these under every Status that is not finished
GENERIC_STARTERS = ["Waiting for customer", "Waiting for internal team", "On hold - other reason"]


def starter_options(doctype, statuses, closed):
    """[(status, sub status)] to start a newly added document type with."""
    known = DEFAULTS.get(doctype)
    if known:
        rows = [(status, name) for status, names in known.items() if status in statuses for name in names]
        if rows:
            return rows
    open_statuses = [s for s in statuses if s not in closed and s != "Cancelled"]
    return [(status, name) for status in open_statuses for name in GENERIC_STARTERS]


# ---------------------------------------------------------------------------
# Settings helpers
# ---------------------------------------------------------------------------

def get_config():
    """{document type: its settings row} for every enabled document type. Cached."""
    config = getattr(frappe.local, "sub_status_config", None)
    if config is None:
        config = frappe.cache.get_value(CACHE_KEY)
        if config is None:
            config = _load_config()
            frappe.cache.set_value(CACHE_KEY, config)
        frappe.local.sub_status_config = config
    return config


def _load_config():
    try:
        rows = frappe.get_all(
            "Sub Status Doctype",
            filters={"parent": SETTINGS, "parenttype": SETTINGS, "enabled": 1},
            fields=[
                "document_type", "status_field", "closed_statuses", "stuck_days",
                "date_field", "party_field", "amount_field",
            ],
            order_by="idx asc",
        )
    except Exception:
        return {}  # the tables are not there yet (first migrate)

    config = {}
    for row in rows:
        config[row.document_type] = {
            "status_field": row.status_field or "status",
            "closed": [s.strip() for s in (row.closed_statuses or "").split(",") if s.strip()],
            "stuck_days": cint(row.stuck_days) or DEFAULT_STUCK_DAYS,
            "date_field": row.date_field or "creation",
            "party_field": row.party_field or "",
            "amount_field": row.amount_field or "",
        }
    return config


def clear_config():
    frappe.cache.delete_value(CACHE_KEY)
    frappe.local.sub_status_config = None


def get_doctype_config(doctype):
    """Settings of one document type, or None when Sub Status is not switched on for it."""
    if not doctype or doctype in OWN_DOCTYPES:
        return None
    config = get_config().get(doctype)
    if not config or not frappe.get_meta(doctype).has_field(SUB):
        return None
    return config


def _doc_config(doc):
    """Same, for the hooks: they run on every document of the site, so stay cheap."""
    if frappe.flags.in_install or frappe.flags.in_migrate or frappe.flags.in_patch:
        return None
    return get_doctype_config(doc.doctype)


def guess_status_field(doctype):
    meta = frappe.get_meta(doctype)
    if frappe.db.exists("Workflow", {"document_type": doctype, "is_active": 1}):
        return frappe.db.get_value("Workflow", {"document_type": doctype, "is_active": 1}, "workflow_state_field")
    if meta.has_field("status"):
        return "status"
    if meta.has_field("workflow_state"):
        return "workflow_state"
    return ""


def _first_column(doctype, candidates):
    meta = frappe.get_meta(doctype)
    for fieldname in candidates:
        field = meta.get_field(fieldname) if fieldname else None
        if field and field.fieldtype not in frappe.model.no_value_fields:
            return fieldname
    return ""


def guess_dashboard_fields(doctype):
    meta = frappe.get_meta(doctype)
    return {
        "date_field": _first_column(doctype, ("transaction_date", "posting_date", "date", "opening_date")) or "creation",
        "party_field": _first_column(
            doctype, ("customer_name", "party_name", "supplier_name", meta.title_field, "title", "customer", "subject")
        ),
        "amount_field": _first_column(doctype, ("base_grand_total", "grand_total", "total_amount", "total")),
    }


def get_status_list(doctype, status_field=None):
    """Statuses of a document type, as configured on the site. Nothing is hardcoded."""
    status_field = status_field or (get_config().get(doctype) or {}).get("status_field") or guess_status_field(doctype)
    if not status_field:
        return []

    workflow = frappe.db.get_value(
        "Workflow", {"document_type": doctype, "is_active": 1, "workflow_state_field": status_field}, "name"
    )
    if workflow:
        states = frappe.get_all(
            "Workflow Document State", filters={"parent": workflow}, pluck="state", order_by="idx asc"
        )
        return list(dict.fromkeys(states))

    field = frappe.get_meta(doctype).get_field(status_field)
    if field and field.fieldtype == "Select":
        return [s for s in (field.options or "").split("\n") if s]

    # Free text or a Link: offer what is in use
    if field:
        used = frappe.get_all(
            doctype, filters={status_field: ("is", "set")}, pluck=status_field, distinct=True, order_by=None, limit=200
        )
        return sorted(u for u in used if u)
    return []


def get_option_map(doctype, active_only=True):
    """{status: [sub status, ...]} of one document type, in the order typed in the settings."""
    filters = {"parent": SETTINGS, "parenttype": SETTINGS, "document_type": doctype}
    if active_only:
        filters["is_active"] = 1
    rows = frappe.get_all(
        "Sub Status Option", filters=filters, fields=["doc_status", "sub_status"], order_by="idx asc"
    )
    option_map = {}
    for row in rows:
        option_map.setdefault(row.doc_status, []).append(row.sub_status)
    return option_map


# ---------------------------------------------------------------------------
# Fields on the document type
# ---------------------------------------------------------------------------

def setup_custom_fields(doctype):
    """Add the Sub Status fields to a document type. Safe to run again."""
    from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

    meta = frappe.get_meta(doctype)
    # Put them at the very end: the form shows them through the Sub Status bar instead
    others = [f.fieldname for f in meta.fields if not f.fieldname.startswith("custom_sub_status")]
    existing = {f.fieldname: f.insert_after for f in meta.fields if f.fieldname.startswith("custom_sub_status")}
    anchor = existing.get(SUB) or (others[-1] if others else None)

    common = {"allow_on_submit": 1, "no_copy": 1, "print_hide": 1}
    fields = [
        {
            "fieldname": SUB,
            "label": "Sub Status",
            "fieldtype": "Select",
            "insert_after": anchor,
            "in_list_view": 1,
            "in_standard_filter": 1,
            "search_index": 1,
            "description": "Where this document is right now, under its Status",
            **common,
        },
        {"fieldname": REASON, "label": "Sub Status Reason", "fieldtype": "Small Text", "insert_after": SUB, **common},
        {
            "fieldname": UPDATED_BY,
            "label": "Sub Status Updated By",
            "fieldtype": "Link",
            "options": "User",
            "insert_after": REASON,
            "read_only": 1,
            **common,
        },
        {
            "fieldname": UPDATED_ON,
            "label": "Sub Status Updated On",
            "fieldtype": "Datetime",
            "insert_after": UPDATED_BY,
            "read_only": 1,
            **common,
        },
        {
            "fieldname": LAST_ACTION,
            "label": "Sub Status Update Type",
            "fieldtype": "Data",
            "insert_after": UPDATED_ON,
            "read_only": 1,
            **common,
        },
        {
            "fieldname": FOR_STATUS,
            "label": "Sub Status Set Under Status",
            "fieldtype": "Data",
            "insert_after": LAST_ACTION,
            "read_only": 1,
            "hidden": 1,
            **common,
        },
    ]
    # The Select options are managed by sync_select_options(); leave them alone on update.
    current_options = frappe.db.get_value("Custom Field", {"dt": doctype, "fieldname": SUB}, "options")
    if current_options:
        fields[0]["options"] = current_options

    create_custom_fields({doctype: fields}, update=True)
    sync_select_options(doctype)
    add_list_view_column(doctype)


def sync_select_options(doctype):
    """
    Keep the Select options of <document> > Sub Status equal to every name that is
    configured or already used. This gives a real dropdown in list filters, and old
    documents stay valid after a name is switched off or removed.
    """
    custom_field = frappe.db.get_value("Custom Field", {"dt": doctype, "fieldname": SUB}, "name")
    if not custom_field:
        return

    names = []
    for subs in get_option_map(doctype, active_only=False).values():
        names.extend(subs)
    names.extend(frappe.get_all(doctype, filters={SUB: ("is", "set")}, pluck=SUB, distinct=True, order_by=None))

    options = "\n" + "\n".join(dict.fromkeys(n for n in names if n))
    if frappe.db.get_value("Custom Field", custom_field, "options") != options:
        frappe.db.set_value("Custom Field", custom_field, "options", options)
        frappe.clear_cache(doctype=doctype)


def add_list_view_column(doctype):
    """
    If the site has a saved column layout for this list, the new field is not shown
    by itself. Put Sub Status right after Status, once.
    """
    saved = frappe.db.get_value("List View Settings", doctype, "fields")
    if not saved:
        return
    try:
        columns = json.loads(saved)
    except ValueError:
        return
    if any(c.get("fieldname") == SUB for c in columns):
        return

    position = next((i + 1 for i, c in enumerate(columns) if c.get("fieldname") == "status_field"), len(columns))
    columns.insert(position, {"fieldname": SUB, "label": "Sub Status"})
    frappe.db.set_value("List View Settings", doctype, "fields", json.dumps(columns))


def after_migrate():
    """
    Make sure every document type that is switched on has its fields. Nothing is
    switched on by itself: a document type starts only when it is added in the settings.
    """
    try:
        clear_config()
        for doctype in get_config():
            if frappe.db.exists("DocType", doctype):
                setup_custom_fields(doctype)
    except Exception:
        frappe.log_error(title="Sub Status setup failed")


# ---------------------------------------------------------------------------
# Document hooks (registered for every document type, see hooks.py)
# ---------------------------------------------------------------------------

class SubStatusError(frappe.ValidationError):
    """A message meant for the user (wrong Sub Status, reason without Sub Status)."""


def _never_block(fn):
    """
    These hooks run inside every save, submit, cancel and status change. Sub Status is
    an add-on: if something unexpected goes wrong in it, the document must still go
    through. The error is written to Error Log instead. Only our own messages to the
    user (SubStatusError) are allowed to stop a save.
    """
    @functools.wraps(fn)
    def wrapper(doc, method=None):
        try:
            config = _doc_config(doc)
            if not config:
                return
            return fn(doc, config)
        except SubStatusError:
            raise
        except Exception:
            frappe.log_error(
                title="Sub Status failed",
                message=f"{fn.__name__} on {doc.get('doctype')} {doc.get('name')}\n\n{frappe.get_traceback()}",
            )
    return wrapper


def _status(doc, config):
    return doc.get(config["status_field"]) or ""


@_never_block
def before_save(doc, config):
    """
    Runs on every save (draft save, submit, and save after submit). Works out what
    happened to the Sub Status, validates it, and stamps who/when/type.
    """
    status = _status(doc, config)
    before = None if doc.is_new() else doc.get_doc_before_save()
    old_sub = (before.get(SUB) if before else None) or None
    old_reason = (before.get(REASON) if before else None) or None
    new_sub = (doc.get(SUB) or "").strip() or None
    new_reason = (doc.get(REASON) or "").strip() or None
    doc.set(SUB, new_sub)
    doc.set(REASON, new_reason)

    if new_sub == old_sub and new_reason == old_reason:
        # Nothing was edited by the user: the stamp fields are system-owned, restore them.
        for fieldname in STAMP_FIELDS:
            doc.set(fieldname, before.get(fieldname) if before else None)

        if new_sub and (doc.get(FOR_STATUS) or "") != status:
            # The document moved to another Status in this save.
            note = _("Status changed from {0} to {1}").format(doc.get(FOR_STATUS) or "-", status or "-")
            _stamp(doc, config, None, None, ACTION_STATUS_CHANGED)
            _queue_log(doc, ACTION_STATUS_CHANGED, old_sub, None, note)
        return

    if new_reason and not new_sub:
        frappe.throw(_("Please select a Sub Status before writing a Sub Status Reason."), exc=SubStatusError)

    status_moved = bool(before) and (before.get(FOR_STATUS) or "") != status
    if new_sub and (new_sub != old_sub or status_moved):
        allowed = get_option_map(doc.doctype).get(status, [])
        if new_sub not in allowed:
            frappe.throw(
                _("Sub Status {0} is not available for Status {1}.").format(
                    frappe.bold(new_sub), frappe.bold(status or "-")
                ),
                title=_("Invalid Sub Status"),
                exc=SubStatusError,
            )

    if not new_sub:
        action = ACTION_CLEARED
    elif not old_sub:
        action = ACTION_SET
    elif new_sub != old_sub:
        action = ACTION_CHANGED
    else:
        action = ACTION_REASON

    _stamp(doc, config, new_sub, new_reason, action)
    _queue_log(doc, action, old_sub, new_sub, new_reason)


@_never_block
def after_save(doc, config):
    """Write the history row once the document itself is saved."""
    entry = doc.flags.pop("sub_status_log", None)
    if entry:
        _insert_log(doc.doctype, doc.name, _status(doc, config), **entry)
    _enforce(doc, config)


@_never_block
def enforce_status_match(doc, config):
    """
    For Status changes that do not go through a normal save (buttons that set the
    Status straight in the database, workflow actions, cancel): clear a Sub Status
    that belongs to a Status the document has already left.
    """
    _enforce(doc, config)


def _enforce(doc, config):
    if not doc.get(SUB):
        return
    status = _status(doc, config)
    if (doc.get(FOR_STATUS) or "") == status:
        return

    old_sub = doc.get(SUB)
    note = _("Status changed from {0} to {1}").format(doc.get(FOR_STATUS) or "-", status or "-")
    _stamp(doc, config, None, None, ACTION_STATUS_CHANGED)
    frappe.db.set_value(
        doc.doctype, doc.name, {fieldname: doc.get(fieldname) for fieldname in ALL_FIELDS}, update_modified=False
    )
    _insert_log(
        doc.doctype,
        doc.name,
        status,
        action=ACTION_STATUS_CHANGED,
        from_sub_status=old_sub,
        to_sub_status=None,
        reason=note,
        changed_by=doc.get(UPDATED_BY),
        changed_on=doc.get(UPDATED_ON),
    )


def on_trash(doc, method=None):
    """History rows go with the document. Never blocks the delete."""
    try:
        if doc.doctype not in OWN_DOCTYPES and doc.doctype in get_config():
            frappe.db.delete(LOG, {"reference_doctype": doc.doctype, "reference_name": doc.name})
    except Exception:
        frappe.log_error(title="Sub Status failed", message=frappe.get_traceback())


def _stamp(doc, config, sub_status, reason, action):
    doc.set(SUB, sub_status)
    doc.set(REASON, reason)
    doc.set(UPDATED_BY, frappe.session.user)
    doc.set(UPDATED_ON, now_datetime())
    doc.set(LAST_ACTION, action)
    doc.set(FOR_STATUS, _status(doc, config) if sub_status else None)


def _queue_log(doc, action, old_sub, new_sub, reason):
    doc.flags.sub_status_log = {
        "action": action,
        "from_sub_status": old_sub,
        "to_sub_status": new_sub,
        "reason": reason,
        "changed_by": doc.get(UPDATED_BY),
        "changed_on": doc.get(UPDATED_ON),
    }


def _insert_log(doctype, name, status, **entry):
    log = frappe.new_doc(LOG)
    log.update({"reference_doctype": doctype, "reference_name": name, "doc_status": status, **entry})
    log.flags.ignore_links = True
    log.insert(ignore_permissions=True)


# ---------------------------------------------------------------------------
# API for the forms, the settings and the dashboard
# ---------------------------------------------------------------------------

def _require_staff(doctype=None):
    """The Sub Status screens are for staff: desk (System) users with read access."""
    if frappe.session.user != "Administrator":
        if frappe.get_cached_value("User", frappe.session.user, "user_type") != "System User":
            frappe.throw(_("Not permitted"), frappe.PermissionError)
    if doctype:
        frappe.has_permission(doctype, "read", throw=True)


def _require_config(doctype):
    config = get_doctype_config(doctype)
    if not config:
        frappe.throw(_("Sub Status is not switched on for {0}.").format(frappe.bold(_(doctype))))
    return config


def get_boot():
    """What the desk needs to know: which document types carry a Sub Status."""
    doctypes = {}
    for doctype, config in get_config().items():
        doctypes[doctype] = {"status_field": config["status_field"]}
    return {"doctypes": doctypes}


def extend_bootinfo(bootinfo):
    try:
        bootinfo.sub_status = get_boot()
    except Exception:
        bootinfo.sub_status = {"doctypes": {}}


@frappe.whitelist()
def get_boot_data():
    _require_staff()
    return get_boot()


@frappe.whitelist()
def get_form_data(doctype, name=None):
    """Dropdown choices per Status, and the history of one document."""
    _require_staff(doctype)
    _require_config(doctype)
    history = []
    if name and frappe.db.exists(doctype, name):
        frappe.has_permission(doctype, "read", doc=name, throw=True)
        history = frappe.get_all(
            LOG,
            filters={"reference_doctype": doctype, "reference_name": name},
            fields=["action", "doc_status", "from_sub_status", "to_sub_status", "reason", "changed_by", "changed_on"],
            order_by="changed_on desc, creation desc",
            limit=100,
        )
        for row in history:
            row.changed_by_name = get_fullname(row.changed_by) if row.changed_by else ""
    return {
        "options": get_option_map(doctype),
        "history": history,
        "can_add": bool(frappe.has_permission(SETTINGS, "write")),
    }


@frappe.whitelist()
def get_doctype_defaults(doctype, status_field=None):
    """
    Everything the settings can fill in by itself for one document type: where its
    Status lives, which Statuses are finished, the dashboard columns, its Statuses and
    a starting set of Sub Statuses. The customer changes any of it afterwards.
    """
    frappe.has_permission(SETTINGS, "read", throw=True)
    if not doctype or not frappe.db.exists("DocType", doctype):
        return {}
    meta = frappe.get_meta(doctype)
    if meta.istable or meta.issingle or doctype in OWN_DOCTYPES:
        frappe.throw(_("{0} cannot carry a Sub Status (child table, single or settings document).").format(
            frappe.bold(_(doctype))
        ))

    status_field = (status_field or "").strip() or guess_status_field(doctype)
    statuses = get_status_list(doctype, status_field) if status_field else []
    closed = [s for s in statuses if s in USUAL_CLOSED]
    return {
        "status_field": status_field,
        "closed_statuses": ", ".join(closed),
        "statuses": statuses,
        "starters": [{"doc_status": status, "sub_status": name} for status, name in starter_options(doctype, statuses, closed)],
        **guess_dashboard_fields(doctype),
    }


@frappe.whitelist()
def get_statuses(rows):
    """
    Statuses offered in Sub Status Settings, for the document types typed there
    (also the ones not saved yet). rows: [{document_type, status_field}]
    """
    frappe.has_permission(SETTINGS, "read", throw=True)
    result = {}
    for row in frappe.parse_json(rows) or []:
        doctype = row.get("document_type")
        if doctype and frappe.db.exists("DocType", doctype):
            result[doctype] = get_status_list(doctype, row.get("status_field") or guess_status_field(doctype))
    return result


@frappe.whitelist(methods=["POST"])
def add_option(doctype, status, sub_status):
    """
    Add a new Sub Status name from the popup on a form, for whoever may edit the
    settings. Returns the name as stored. A name that is switched off is switched on.
    """
    frappe.has_permission(SETTINGS, "write", throw=True)
    _require_config(doctype)
    sub_status = " ".join((sub_status or "").split())
    if not sub_status:
        frappe.throw(_("Please type the new Sub Status."))

    settings = frappe.get_single(SETTINGS)
    for row in settings.options:
        if row.document_type == doctype and row.doc_status == status and row.sub_status.lower() == sub_status.lower():
            if row.is_active:
                return row.sub_status
            row.is_active = 1
            settings.save()
            return row.sub_status

    # Keep the names of one Status together in the table
    rows = settings.options
    last = max((i for i, r in enumerate(rows) if r.document_type == doctype and r.doc_status == status), default=None)
    settings.append("options", {"document_type": doctype, "doc_status": status, "sub_status": sub_status, "is_active": 1})
    if last is not None:
        rows.insert(last + 1, rows.pop())
        for idx, row in enumerate(rows, start=1):
            row.idx = idx
    settings.save()
    return sub_status


def _waiting_days(row, now):
    """
    How long the document has been waiting: since its Sub Status was last touched,
    or, when it has no Sub Status, since its date.
    """
    start = row.get("updated_on") if row.get("sub_status") and row.get("updated_on") else row.get("doc_date")
    if not start:
        return 0
    return round(max((now - get_datetime(start)).total_seconds() / 86400, 0), 1)


def _open_filters(config, include_closed, from_date=None, to_date=None):
    filters = [["docstatus", "<", 2]]
    if not cint(include_closed) and config["closed"]:
        filters.append([config["status_field"], "not in", config["closed"]])
    if from_date or to_date:
        filters.append([
            config["date_field"], "between", [getdate(from_date or "1900-01-01"), getdate(to_date or "2999-12-31")]
        ])
    return filters


def _column_labels(doctype, config):
    meta = frappe.get_meta(doctype)

    def label(fieldname, fallback):
        field = meta.get_field(fieldname) if fieldname else None
        return field.label if field and field.label else fallback

    return {
        "date_label": label(config["date_field"], _("Created On")),
        "party_label": label(config["party_field"], ""),
        "amount_label": label(config["amount_field"], ""),
        "status_label": label(config["status_field"], _("Status")),
    }


@frappe.whitelist()
def get_dashboard(doctype=None, include_closed=0, from_date=None, to_date=None):
    """Everything the Sub Status dashboard shows above the document table."""
    _require_staff()
    available = [d for d in get_config() if get_doctype_config(d) and frappe.has_permission(d, "read")]
    if not doctype:
        doctype = available[0] if available else None
    if not doctype:
        return {"doctypes": [], "doctype": None}
    _require_staff(doctype)
    config = _require_config(doctype)

    status_field, amount_field = config["status_field"], config["amount_field"]
    fields = ["name", f"{status_field} as status", f"{SUB} as sub_status", f"{UPDATED_ON} as updated_on",
              f"{config['date_field']} as doc_date"]
    if amount_field:
        fields.append(f"{amount_field} as amount")

    now = now_datetime()
    stuck_days = config["stuck_days"]
    docs = frappe.get_list(
        doctype, filters=_open_filters(config, include_closed, from_date, to_date), fields=fields, limit_page_length=0
    )

    option_map = get_option_map(doctype)
    by_status = {}
    kpis = {"docs": 0, "amount": 0, "tagged": 0, "untagged": 0, "stuck": 0, "longest_days": 0, "longest_doc": None}

    for doc in docs:
        waiting = _waiting_days(doc, now)
        amount = flt(doc.get("amount"))
        name = doc.sub_status or None

        status = by_status.setdefault(doc.status or "", {})
        sub = status.setdefault(name, {"sub_status": name, "docs": 0, "amount": 0, "oldest_days": 0, "stuck": 0})
        sub["docs"] += 1
        sub["amount"] += amount
        sub["oldest_days"] = max(sub["oldest_days"], waiting)

        kpis["docs"] += 1
        kpis["amount"] += amount
        if name:
            kpis["tagged"] += 1
            if waiting >= stuck_days:
                sub["stuck"] += 1
                kpis["stuck"] += 1
            if waiting > kpis["longest_days"]:
                kpis["longest_days"] = waiting
                kpis["longest_doc"] = doc.name
        else:
            kpis["untagged"] += 1

    all_statuses = get_status_list(doctype, status_field)
    status_order = [s for s in all_statuses if s in by_status or s in option_map]
    status_order += [s for s in by_status if s not in status_order]

    statuses = []
    for status in status_order:
        if not cint(include_closed) and status in config["closed"]:
            continue
        found = by_status.get(status, {})
        # Configured Sub Statuses first (also when empty), then names only used on old documents.
        names = list(option_map.get(status, []))
        names += [n for n in found if n and n not in names]
        empty = {"docs": 0, "amount": 0, "oldest_days": 0, "stuck": 0}
        subs = [found.get(n) or {"sub_status": n, **empty} for n in names]
        blank = found.get(None) or {"sub_status": None, **empty}
        statuses.append({
            "status": status,
            "docs": sum(s["docs"] for s in subs) + blank["docs"],
            "amount": sum(s["amount"] for s in subs) + blank["amount"],
            "tagged": sum(s["docs"] for s in subs),
            "stuck": sum(s["stuck"] for s in subs),
            "subs": subs,
            "untagged": blank,
        })

    activity = frappe.get_all(
        LOG,
        filters={"reference_doctype": doctype},
        fields=["reference_name", "action", "doc_status", "from_sub_status", "to_sub_status", "reason",
                "changed_by", "changed_on"],
        order_by="changed_on desc, creation desc",
        limit=12,
    )
    for row in activity:
        row.changed_by_name = get_fullname(row.changed_by) if row.changed_by else ""

    return {
        "doctypes": available,
        "doctype": doctype,
        "status_field": status_field,
        "kpis": kpis,
        "statuses": statuses,
        "all_statuses": all_statuses,
        "closed_statuses": config["closed"],
        "activity": activity,
        "stuck_days": stuck_days,
        "has_amount": bool(amount_field),
        "has_party": bool(config["party_field"]),
        "currency": frappe.defaults.get_global_default("currency"),
        **_column_labels(doctype, config),
    }


@frappe.whitelist()
def get_dashboard_docs(
    doctype, status=None, sub_status=None, min_days=0, include_closed=0, from_date=None, to_date=None,
    search=None, limit=200
):
    """
    Documents behind a dashboard selection, longest waiting first.
    sub_status: a name, "__none__" (no Sub Status), "__any__" (has one), or blank (all).
    """
    _require_staff(doctype)
    config = _require_config(doctype)
    status_field, party_field, amount_field = config["status_field"], config["party_field"], config["amount_field"]

    filters = _open_filters(config, include_closed, from_date, to_date)
    if status is not None and status != "":
        filters.append([status_field, "=", status])
    if sub_status == NO_SUB_STATUS:
        filters.append([SUB, "is", "not set"])
    elif sub_status == ANY_SUB_STATUS:
        filters.append([SUB, "is", "set"])
    elif sub_status:
        filters.append([SUB, "=", sub_status])

    or_filters = None
    search = (search or "").strip()
    if search:
        like = f"%{search}%"
        or_filters = [["name", "like", like], [SUB, "like", like], [REASON, "like", like]]
        if party_field:
            or_filters.append([party_field, "like", like])

    fields = [
        "name",
        f"{status_field} as status",
        f"{config['date_field']} as doc_date",
        f"{SUB} as sub_status",
        f"{REASON} as reason",
        f"{UPDATED_BY} as updated_by",
        f"{UPDATED_ON} as updated_on",
        f"{LAST_ACTION} as last_action",
    ]
    if party_field:
        fields.append(f"{party_field} as party")
    if amount_field:
        fields.append(f"{amount_field} as amount")

    docs = frappe.get_list(
        doctype, filters=filters, or_filters=or_filters, fields=fields,
        order_by=f"{config['date_field']} asc", limit_page_length=5000,
    )

    now = now_datetime()
    min_days = flt(min_days)
    rows = []
    for doc in docs:
        doc.waiting_days = _waiting_days(doc, now)
        if doc.waiting_days < min_days:
            continue
        doc.updated_by_name = get_fullname(doc.updated_by) if doc.updated_by else ""
        rows.append(doc)

    rows.sort(key=lambda d: d.waiting_days, reverse=True)
    limit = min(cint(limit) or 200, 2000)
    return {"docs": rows[:limit], "total": len(rows)}
