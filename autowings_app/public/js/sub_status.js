// ---------------------------------------------------------------------------
// Sub Status on any form.
// Which document types carry it comes from Sub Status Settings (frappe.boot.sub_status).
// The form gets one compact row on top + a popup to add / update it. The real fields
// stay on the document (list column, filters, reports) but are hidden on the form.
// ---------------------------------------------------------------------------
(function () {
    const FIELDS = [
        'custom_sub_status', 'custom_sub_status_reason', 'custom_sub_status_updated_by',
        'custom_sub_status_updated_on', 'custom_sub_status_last_action', 'custom_sub_status_for_status'
    ];

    function config(frm) {
        const doctypes = (frappe.boot.sub_status || {}).doctypes || {};
        return doctypes[frm.doctype] || null;
    }

    function status(frm) {
        return frm.doc[config(frm).status_field] || '';
    }

    $(document).on('form-refresh', function (e, frm) {
        if (!frm || !frm.fields_dict || !frm.fields_dict.custom_sub_status) return;
        frm.toggle_display(FIELDS, false);

        if (!config(frm)) {
            // Switched off in the settings: the fields stay hidden, the bar goes away
            if (frm.sub_status_bar) frm.sub_status_bar.hide();
            return;
        }
        render_bar(frm);

        const docname = frm.doc.name;
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_form_data',
            args: { doctype: frm.doctype, name: frm.is_new() ? null : docname },
            callback: function (r) {
                if (!r.message || frm.doc.name !== docname) return;
                frm.sub_status_data = r.message;
                render_bar(frm);
            }
        });
    });

    function choices(frm) {
        const option_map = (frm.sub_status_data || {}).options || {};
        const list = (option_map[status(frm)] || []).slice();
        const current = frm.doc.custom_sub_status;
        // Keep showing a value that was switched off later in the settings
        if (current && !list.includes(current)) list.push(current);
        return list;
    }

    function render_bar(frm) {
        const esc = frappe.utils.escape_html;
        const doc = frm.doc;
        const history = (frm.sub_status_data || {}).history || [];
        const can_edit = doc.docstatus < 2 && frm.perm[0] && frm.perm[0].write;

        if (!frm.sub_status_bar) {
            // Above the tabs / first section, so it is seen whatever tab is open
            frm.sub_status_bar = $(`<div class="sub-status-bar" style="padding: 8px var(--padding-md);
                border-bottom: 1px solid var(--border-color); background: var(--subtle-fg);"></div>`)
                .prependTo(frm.layout.wrapper);
        }

        let middle;
        if (doc.custom_sub_status) {
            const who = doc.custom_sub_status_updated_by ? frappe.user.full_name(doc.custom_sub_status_updated_by) : '';
            const when = doc.custom_sub_status_updated_on ? frappe.datetime.str_to_user(doc.custom_sub_status_updated_on) : '';
            middle = `
                <span class="indicator-pill blue no-indicator-dot" style="flex-shrink: 0;">${esc(doc.custom_sub_status)}</span>
                <span class="ellipsis" style="flex: 1; min-width: 0;" title="${esc(doc.custom_sub_status_reason || '')}">
                    ${esc(doc.custom_sub_status_reason || '')}</span>
                <span class="text-muted small" style="white-space: nowrap;">${esc([who, when].filter(Boolean).join(' · '))}</span>`;
        } else {
            middle = `<span class="text-muted" style="flex: 1;">${__('Not set')}</span>`;
        }

        const $row = $(`
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <span class="text-muted small" style="white-space: nowrap;">${__('Sub Status')}</span>
                ${middle}
                ${history.length ? `<button class="btn btn-xs btn-default sub-status-history">${__('History')} (${history.length})</button>` : ''}
                ${can_edit ? `<button class="btn btn-xs btn-primary sub-status-edit">
                    ${doc.custom_sub_status ? __('Update Sub Status') : __('Add Sub Status')}</button>` : ''}
            </div>`);

        $row.find('.sub-status-edit').on('click', () => open_dialog(frm));
        $row.find('.sub-status-history').on('click', () => open_dialog(frm, true));
        frm.sub_status_bar.show().empty().append($row);
    }

    function open_dialog(frm, history_only) {
        const doc = frm.doc;
        const current_status = status(frm);
        const list = choices(frm);
        const history = (frm.sub_status_data || {}).history || [];
        const fields = [];

        if (!history_only) {
            fields.push(
                {
                    fieldname: 'sub_status', label: __('Sub Status'), fieldtype: 'Select',
                    options: [''].concat(list), default: doc.custom_sub_status || '',
                    description: list.length
                        ? __('Choices for Status: {0}. Leave blank to clear.', [__(current_status) || '-'])
                        : __('No Sub Status is set up for {0} > Status: {1}.', [__(frm.doctype), __(current_status) || '-'])
                            + (frappe.model.can_write('Sub Status Settings')
                                ? ` <a href="/app/sub-status-settings" target="_blank">${__('Add them in Sub Status Settings')}</a>`
                                  + ' ' + __('(Sub Statuses table: Document Type, Status, Sub Status), then reopen this form.')
                                : ' ' + __('Ask your manager to add them in Sub Status Settings.'))
                },
                {
                    fieldname: 'reason', label: __('Reason'), fieldtype: 'Small Text',
                    default: doc.custom_sub_status_reason || ''
                }
            );
            if ((frm.sub_status_data || {}).can_add) {
                // Whoever may edit the settings can add a missing name right here
                fields.splice(1, 0, {
                    fieldname: 'new_sub_status', label: __('Or add a new Sub Status'), fieldtype: 'Data',
                    description: __('Saved for {0} > {1}, so everyone can pick it next time.', [__(frm.doctype), __(current_status) || '-'])
                });
            }
        }
        if (history.length) {
            fields.push(
                { fieldtype: 'Section Break', label: history_only ? '' : __('History') },
                { fieldname: 'history', fieldtype: 'HTML', options: history_html(history) }
            );
        }

        const dialog = new frappe.ui.Dialog({
            title: history_only ? __('Sub Status History') : __('Sub Status - {0}', [__(current_status) || __(frm.doctype)]),
            size: history.length ? 'large' : 'small',
            fields: fields
        });

        if (!history_only) {
            const apply = function (values) {
                const sub_status = values.sub_status || '';
                const reason = (values.reason || '').trim();
                if (reason && !sub_status) {
                    frappe.msgprint(__('Please select a Sub Status before writing a Reason.'));
                    return;
                }
                if (sub_status === (doc.custom_sub_status || '') && reason === (doc.custom_sub_status_reason || '')) {
                    dialog.hide();
                    return;
                }

                const old = { custom_sub_status: doc.custom_sub_status || '', custom_sub_status_reason: doc.custom_sub_status_reason || '' };
                const was_dirty = frm.is_dirty();
                frm.set_value({ custom_sub_status: sub_status, custom_sub_status_reason: reason }).then(function () {
                    if (frm.is_new()) {
                        // Not saved yet: the Sub Status is saved together with the document
                        dialog.hide();
                        render_bar(frm);
                        return;
                    }
                    dialog.disable_primary_action();
                    frm.save(doc.docstatus === 1 ? 'Update' : 'Save').then(function () {
                        dialog.hide();
                    }).catch(function () {
                        dialog.enable_primary_action();
                        // Save was refused: put the old values back
                        if (was_dirty) frm.set_value(old); else frm.reload_doc();
                    });
                });
            };

            dialog.set_primary_action(__('Save'), function (values) {
                const typed = (values.new_sub_status || '').trim();
                if (!typed) { apply(values); return; }
                // First store the new name in the settings, then use it on this document
                frappe.call({
                    method: 'autowings_app.sub_status.engine.add_option',
                    args: { doctype: frm.doctype, status: current_status, sub_status: typed },
                    callback: function (r) {
                        if (!r.message) return;
                        const option_map = frm.sub_status_data.options;
                        option_map[current_status] = option_map[current_status] || [];
                        if (!option_map[current_status].includes(r.message)) option_map[current_status].push(r.message);
                        apply(Object.assign({}, values, { sub_status: r.message }));
                    }
                });
            });
        }
        dialog.show();
    }

    function history_html(history) {
        const esc = frappe.utils.escape_html;
        const rows = history.map(function (h) {
            return `<tr>
                <td style="white-space: nowrap;">${frappe.datetime.str_to_user(h.changed_on)}</td>
                <td>${esc(h.changed_by_name || h.changed_by || '')}</td>
                <td>${esc(__(h.action || ''))}</td>
                <td>${esc(__(h.doc_status || ''))}</td>
                <td>${esc(h.from_sub_status || '-')}</td>
                <td>${esc(h.to_sub_status || '-')}</td>
                <td>${esc(h.reason || '')}</td>
            </tr>`;
        }).join('');

        return `
            <div class="table-responsive" style="max-height: 320px; overflow-y: auto;">
                <table class="table table-bordered table-sm small" style="margin-bottom: 0;">
                    <thead>
                        <tr>
                            <th>${__('When')}</th>
                            <th>${__('By')}</th>
                            <th>${__('Update Type')}</th>
                            <th>${__('Status')}</th>
                            <th>${__('From')}</th>
                            <th>${__('To')}</th>
                            <th>${__('Reason')}</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>`;
    }
})();
