frappe.ui.form.on('Sub Status Settings', {
    setup: function (frm) {
        // Only document types that can carry a Sub Status
        frm.set_query('document_type', 'doctypes', function () {
            return { filters: { istable: 0, issingle: 0 } };
        });
        // In the Sub Statuses table: only the document types added above
        frm.set_query('document_type', 'options', function () {
            const names = (frm.doc.doctypes || []).map((d) => d.document_type).filter(Boolean);
            return { filters: { name: ['in', names] } };
        });
    },

    refresh: function (frm) {
        frm.trigger('load_statuses');
        frm.add_custom_button(__('Open Dashboard'), function () {
            frappe.set_route('sub-status-dashboard');
        });
    },

    after_save: function (frm) {
        // Forms that are already open learn about the change without a page reload
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_boot_data',
            callback: function (r) { if (r.message) frappe.boot.sub_status = r.message; }
        });
    },

    // The Status choices come from the documents themselves, nothing is hardcoded here
    load_statuses: function (frm) {
        const rows = (frm.doc.doctypes || []).filter((d) => d.document_type)
            .map((d) => ({ document_type: d.document_type, status_field: d.status_field }));
        if (!rows.length) return;
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_statuses',
            args: { rows: rows },
            callback: function (r) {
                frm.sub_status_lists = r.message || {};
                set_status_choices(frm);
                frm.refresh_field('options');
            }
        });
    },

    // Button under the Documents table: Statuses + a starting set of Sub Statuses for every document above
    fetch_statuses: function (frm) {
        const docs = (frm.doc.doctypes || []).filter((d) => d.document_type);
        if (!docs.length) {
            frappe.msgprint(__('Add a document type in the Documents table first.'));
            return;
        }
        const have = new Set((frm.doc.options || []).map((o) =>
            [o.document_type, o.doc_status, (o.sub_status || '').trim().toLowerCase()].join('|')));
        const added = [];
        const calls = docs.map((d) => frappe.call({
            method: 'autowings_app.sub_status.engine.get_doctype_defaults',
            args: { doctype: d.document_type, status_field: d.status_field }
        }).then((r) => {
            const m = r.message || {};
            (frm.sub_status_lists = frm.sub_status_lists || {})[d.document_type] = m.statuses || [];
            return { doctype: d.document_type, starters: m.starters || [] };
        }));

        Promise.all(calls).then((results) => {
            // Empty rows left over from "Add Row" are dropped first
            frm.doc.options = (frm.doc.options || []).filter((o) => (o.sub_status || '').trim());
            results.forEach((res) => {
                let count = 0;
                res.starters.forEach((s) => {
                    const key = [res.doctype, s.doc_status, s.sub_status.toLowerCase()].join('|');
                    if (have.has(key)) return;
                    have.add(key);
                    frm.add_child('options', {
                        document_type: res.doctype, doc_status: s.doc_status, sub_status: s.sub_status, is_active: 1
                    });
                    count++;
                });
                added.push(`${__(res.doctype)}: ${count}`);
            });
            // Keep each document's rows together, in the order of the Documents table
            const order = docs.map((d) => d.document_type);
            frm.doc.options.sort((a, b) => order.indexOf(a.document_type) - order.indexOf(b.document_type));
            frm.doc.options.forEach((o, i) => { o.idx = i + 1; });
            set_status_choices(frm);
            frm.refresh_field('options');
            frm.dirty();
            frappe.show_alert({
                message: __('Sub Statuses added - {0}. Check them and press Save.', [added.join(', ')]), indicator: 'green'
            }, 7);
        });
    }
});

function set_status_choices(frm) {
    const all = [];
    Object.values(frm.sub_status_lists || {}).forEach((list) => list.forEach((s) => { if (!all.includes(s)) all.push(s); }));
    frm.fields_dict.options.grid.update_docfield_property('doc_status', 'options', [''].concat(all));
}

frappe.ui.form.on('Sub Status Doctype', {
    // Picking a document type fills the rest of the row by itself
    document_type: function (frm, cdt, cdn) {
        const row = locals[cdt][cdn];
        if (!row.document_type) return;
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_doctype_defaults',
            args: { doctype: row.document_type },
            callback: function (r) {
                const m = r.message;
                if (!m || locals[cdt][cdn].document_type !== row.document_type) return;
                ['status_field', 'closed_statuses', 'date_field', 'party_field', 'amount_field'].forEach((f) => {
                    frappe.model.set_value(cdt, cdn, f, m[f] || '');
                });
                if (!row.stuck_days) frappe.model.set_value(cdt, cdn, 'stuck_days', 3);
                (frm.sub_status_lists = frm.sub_status_lists || {})[row.document_type] = m.statuses || [];
                set_status_choices(frm);
                if (!m.status_field) {
                    frappe.msgprint(__('{0} has no Status field. Please type the fieldname that holds its Status.', [row.document_type]));
                } else {
                    frappe.show_alert({
                        message: __('{0}: Statuses found - {1}. Press Fetch Statuses to add its Sub Statuses.',
                            [row.document_type, (m.statuses || []).join(', ') || '-']), indicator: 'blue'
                    }, 7);
                }
            }
        });
    },
    status_field: function (frm) { frm.trigger('load_statuses'); }
});

frappe.ui.form.on('Sub Status Option', {
    // A new row starts on the document type of the row above: less typing
    options_add: function (frm, cdt, cdn) {
        const rows = frm.doc.options || [];
        const row = locals[cdt][cdn];
        const above = rows[rows.indexOf(row) - 1];
        const only = (frm.doc.doctypes || []).length === 1 ? frm.doc.doctypes[0].document_type : null;
        const doctype = (above && above.document_type) || only;
        if (doctype && !row.document_type) frappe.model.set_value(cdt, cdn, 'document_type', doctype);
        if (above && above.doc_status && !row.doc_status) frappe.model.set_value(cdt, cdn, 'doc_status', above.doc_status);
    },

    doc_status: function (frm, cdt, cdn) {
        const row = locals[cdt][cdn];
        const list = (frm.sub_status_lists || {})[row.document_type];
        if (row.doc_status && list && !list.includes(row.doc_status)) {
            frappe.show_alert({
                message: __('{0} is not a Status of {1}', [row.doc_status, row.document_type]), indicator: 'orange'
            });
        }
    }
});
