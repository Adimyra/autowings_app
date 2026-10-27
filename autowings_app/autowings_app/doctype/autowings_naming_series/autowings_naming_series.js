// Copyright (c) 2025, Adimyra Systems Private Limited and contributors
// For license information, please see license.txt

// frappe.ui.form.on("Autowings Naming Series", {
// 	refresh(frm) {

// 	},
// });

frappe.ui.form.on('Autowings Naming Series', {
    onload: function(frm) {
        console.log("Autowings Naming Series form loaded");  // Debug: Confirm script is running
        frappe.call({
            method: "autowings_app.api.get_sales_invoice_series",
            callback: function(r) {
                console.log("Response from get_sales_invoice_series:", r);  // Debug: Check response
                if (r.message && Array.isArray(r.message) && r.message.length > 0) {
                    let options = r.message.join("\n");  // Convert list to newline-separated string
                    console.log("Setting options for sales_naming_series:", options);  // Debug: Check options

                    // Use the same approach as User Privileges Settings
                    frm.fields_dict['autowings_naming_series_configuration'].grid.fields_map['sales_naming_series'].options = options;
                    
                    // Refresh the child table to reflect the changes
                    frm.refresh_field('autowings_naming_series_configuration');
                    console.log("Child table refreshed with new options");  // Debug: Confirm refresh
                } else {
                    console.log("No valid naming series received:", r.message);  // Debug: If no options
                }
            },
            error: function(err) {
                console.log("Error calling get_sales_invoice_series:", err);  // Debug: Catch errors
            }
        });
    }
});


// added custom btn 
frappe.ui.form.on('Autowings Naming Series', {
    refresh: function(frm) {
        // Add custom button 'Update'
        frm.add_custom_button(__('Update'), function() {
            // Check if document is not submitted (docstatus === 0)
            if (frm.doc.docstatus !== 0) {
                frappe.msgprint(__('This action is only available for unsubmitted documents.'));
                return;
            }

            // Call server-side method to update misc_account and enabled fields
            frappe.call({
                method: 'autowings_app.autowings_app.doctype.autowings_naming_series.autowings_naming_series.update_autowings_naming_series',
                args: {
                    docname: frm.doc.name
                },
                callback: function(response) {
                    if (response.message) {
                        // Refresh the form to reflect changes
                        frm.reload_doc();
                        frappe.msgprint(__('Update completed successfully.'));
                    }
                },
                error: function(err) {
                    frappe.msgprint(__('Error during update: {0}', [err.message]));
                }
            });
        }).addClass("btn btn-secondary").css({
            "background-color": "#6c757d",
            "color": "white",
            "font-weight": "bold"
        });
    }
});



// naming series configuration for delivery note and job card
frappe.ui.form.on('Autowings Naming Series', {
    onload: function(frm) {
        console.log("Autowings Naming Series form loaded");

        // Fetch Delivery Note naming series
        frappe.call({
            method: "autowings_app.api.get_delivery_note_series",
            callback: function(r) {
                console.log("Response from get_delivery_note_series:", r);
                if (r.message && Array.isArray(r.message) && r.message.length > 0) {
                    let options = r.message.join("\n");
                    console.log("Setting options for delivery_note_naming_series:", options);

                    // Set options for delivery_note_naming_series in the delivery_note child table
                    frm.fields_dict['delivery_note'].grid.fields_map['delivery_note_naming_series'].options = options;

                    // Refresh the delivery_note child table
                    frm.refresh_field('delivery_note');
                    console.log("Delivery note child table refreshed with new options");
                } else {
                    console.log("No valid delivery note naming series received:", r.message);
                }
            },
            error: function(err) {
                console.log("Error calling get_delivery_note_series:", err);
            }
        });

        // Fetch AW Job Card naming series
        frappe.call({
            method: "autowings_app.api.get_job_card_series",
            callback: function(r) {
                console.log("Response from get_job_card_series:", r);
                if (r.message && Array.isArray(r.message) && r.message.length > 0) {
                    let options = r.message.join("\n");
                    console.log("Setting options for job_card_naming_series:", options);

                    // Set options for job_card_naming_series in the job_card child table
                    frm.fields_dict['job_card'].grid.fields_map['job_card_naming_series'].options = options;

                    // Refresh the job_card child table
                    frm.refresh_field('job_card');
                    console.log("Job card child table refreshed with new options");
                } else {
                    console.log("No valid job card naming series received:", r.message);
                }
            },
            error: function(err) {
                console.log("Error calling get_job_card_series:", err);
            }
        });
    }
});

// company-wise setup: start a company from another company's rows, with its own fresh prefixes
const AW_SERIES_TABLES = {
    autowings_naming_series_configuration: "sales_naming_series",
    delivery_note: "delivery_note_naming_series",
    job_card: "job_card_naming_series",
};

frappe.ui.form.on('Autowings Naming Series', {
    refresh: function(frm) {
        frm.set_query("warehouse", "delivery_note", () => ({
            filters: { company: frm.doc.company, is_group: 0 },
        }));
        if (!frm.doc.company) return;

        frm.add_custom_button(__('Copy from Company'), () => aw_copy_from_company(frm));

        if (frm.is_new() && !(frm.doc.autowings_naming_series_configuration || []).length) {
            frm.dashboard.set_headline(
                __("New company setup: click <b>Copy from Company</b> to bring in an existing company's types with fresh prefixes for {0}.", [frm.doc.company.bold()])
            );
        }
    },
    company: function(frm) {
        frm.refresh();
    },
});

function aw_copy_from_company(frm) {
    const d = new frappe.ui.Dialog({
        title: __('Copy from Company'),
        fields: [
            {
                fieldname: 'source', fieldtype: 'Link', options: 'Autowings Naming Series', label: __('Copy setup of'), reqd: 1,
                get_query: () => ({ filters: { company: ['!=', frm.doc.company] } }),
            },
            {
                fieldtype: 'HTML',
                options: `<p class="text-muted small">${__("All rows are copied with {0}'s abbreviation added to each prefix (e.g. <code>.FY./VS/.####.</code> becomes <code>.FY.ABBR/VS/.####.</code>), so numbering starts again from 0001. Delivery Note warehouses are cleared: pick {0}'s own. Existing rows in this form are replaced.", [frappe.utils.escape_html(frm.doc.company)])}</p>`,
            },
        ],
        primary_action_label: __('Copy'),
        primary_action: ({ source }) => {
            frappe.call({
                method: 'autowings_app.naming.copy_from_company',
                args: { source_company: source, target_company: frm.doc.company },
                freeze: true,
                callback: (r) => {
                    if (!r.message) return;
                    Object.entries(r.message).forEach(([table, rows]) => {
                        frm.clear_table(table);
                        rows.forEach((row) => frm.add_child(table, row));
                        const field = AW_SERIES_TABLES[table];
                        const grid_field = field && frm.fields_dict[table].grid.fields_map[field];
                        if (grid_field) {
                            // new prefixes become selectable now; saving adds them to the doctype's naming series list
                            const options = (grid_field.options || '').split('\n').filter(Boolean);
                            rows.forEach((row) => row[field] && !options.includes(row[field]) && options.push(row[field]));
                            grid_field.options = options.join('\n');
                        }
                        frm.refresh_field(table);
                    });
                    frm.dirty();
                    d.hide();
                    frappe.show_alert({ message: __('Copied. Check the prefixes and Delivery Note warehouses, then Save.'), indicator: 'green' }, 7);
                },
            });
        },
    });
    d.show();
}
