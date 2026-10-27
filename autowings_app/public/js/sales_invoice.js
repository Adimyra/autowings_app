

// frappe.ui.form.on("Sales Invoice", {
//     custom_insurance_provider: function(frm) {
//         if (frm.doc.custom_insurance_provider) {
//             frappe.call({
//                 method: "autowings_app.custom_scripts.sales_invoice.get_insurance_policies",
//                 args: { provider: frm.doc.custom_insurance_provider },
//                 callback: function(response) {
//                     let policies = response.message || [];
//                     let options = policies.map(policy => ({
//                         label: policy.policy_name,
//                         value: policy.policy_name // Use policy_name as the value
//                     }));

//                     frm.set_df_property("custom_insurance_policy", "options", options);
//                     frm.refresh_field("custom_insurance_policy");
//                     if (options.length === 0) {
//                         frm.set_value("custom_insurance_policy", "");
//                     }
//                 }
//             });
//         } else {
//             frm.set_df_property("custom_insurance_policy", "options", []);
//             frm.set_value("custom_insurance_policy", "");
//         }
//     }
// });



// frappe.ui.form.on("Sales Invoice", {
//     onload: function(frm) {
//         // Handle modal logic on form load
//         handle_modal_logic(frm);
//     },

//     refresh: function(frm) {
//         // Handle modal logic on refresh
//         handle_modal_logic(frm);
//         // Hide vehicle-related fields for Spare, Other, or Service sales
//         toggle_vehicle_fields(frm);
//         // Show custom_sub_sales_type field only if custom_sale_type is set
//         frm.toggle_display("custom_sub_sales_type", !!frm.doc.custom_sale_type);
//     },

//     custom_sale_type: function(frm) {
//         // Make the custom_sale_type field read-only after selection
//         frm.set_df_property("custom_sale_type", "read_only", 1);

//         // Clear custom_sub_sales_type and naming_series when sale type changes
//         frm.set_value("custom_sub_sales_type", "");
//         frm.set_value("naming_series", "");

//         // Toggle vehicle-related sections visibility and set update_stock
//         toggle_vehicle_fields(frm);

//         // Show Sub Sales Type modal since custom_sale_type is now set
//         if (frm.doc.custom_sale_type) {
//             show_sub_sales_type_modal(frm);
//         }

//         // Show custom_sub_sales_type field now that custom_sale_type is set
//         frm.toggle_display("custom_sub_sales_type", true);

//         // Validate item constraints for Vehicle sales
//         if (frm.doc.custom_sale_type === "Vehicle") {
//             if (frm.doc.items.length > 1) {
//                 frappe.throw(__("Only one item is allowed in the Items table for Vehicle sales."));
//             }
//             if (frm.doc.items.length === 1 && frm.doc.items[0].qty > 1) {
//                 frappe.throw(__("Quantity must be 1 for a Vehicle sale."));
//             }
//             // Autofill custom_vin table with item details
//             populate_vin_table(frm);
//         }
//     },

//     validate: function(frm) {
//         // Prevent submission if `custom_sale_type` is not set
//         if (!frm.doc.custom_sale_type) {
//             enforce_sale_type_selection(frm);
//             frappe.throw(__("Please select a Sale Type (Spare, Other, Vehicle, or Service) before saving."));
//         }

//         // Prevent submission if `custom_sub_sales_type` is not set
//         if (!frm.doc.custom_sub_sales_type) {
//             frappe.throw(__("Please select a Sub Sales Type."));
//         }

//         // Additional validation for Vehicle sales
//         if (frm.doc.custom_sale_type === "Vehicle" && frm.doc.update_stock) {
//             if (!frm.doc.custom_vin || !frm.doc.custom_vin.length) {
//                 frappe.throw(__("Chassis Number details are required in VIN table for Vehicle sales with update_stock enabled."));
//             }
//         }
//     }
// });

// // **Handle Modal Logic for Sale Type and Sub Sales Type**
// function handle_modal_logic(frm) {
//     if (!frm.is_new()) return; // Only handle modals for new documents

//     // If custom_sale_type is not set, show the Sale Type modal
//     if (!frm.doc.custom_sale_type) {
//         enforce_sale_type_selection(frm);
//     }
//     // If custom_sale_type is set but custom_sub_sales_type is not, show the Sub Sales Type modal
//     else if (frm.doc.custom_sale_type && !frm.doc.custom_sub_sales_type) {
//         // Ensure custom_sale_type is read-only since it's already set (e.g., via URL)
//         frm.set_df_property("custom_sale_type", "read_only", 1);
//         // Toggle vehicle-related sections visibility and set update_stock
//         toggle_vehicle_fields(frm);
//         // Show custom_sub_sales_type field
//         frm.toggle_display("custom_sub_sales_type", true);
//         // Show the Sub Sales Type modal
//         show_sub_sales_type_modal(frm);
//     }
// }
// // **Enforce Sale Type Selection Modal**
// function enforce_sale_type_selection(frm) {
//     if (window.saleTypeDialogActive) return; // Prevent multiple popups
//     window.saleTypeDialogActive = true;

//     // Fetch enabled sales types
//     frappe.call({
//         method: "autowings_app.api.get_enabled_sales_types",
//         callback: function(response) {
//             let sales_types = response.message || [];

//             // If no sales types, show error and return
//             if (sales_types.length === 0) {
//                 frappe.msgprint({
//                     title: __("Configuration Error"),
//                     message: __("No enabled Sales Types found for {0}. Please configure in Autowings Naming Series.", [frm.doc.company]),
//                     indicator: "red"
//                 });
//                 window.saleTypeDialogActive = false;
//                 return;
//             }

//             // Create modal with dynamic buttons
//             let wrapper = document.createElement("div");
//             wrapper.id = "sale-type-overlay";

//             // Generate buttons HTML for each sales type
//             let buttons_html = sales_types.map((sales_type, index) => `
//                 <button id="sell_${index}" class="custom-button"
//                     style="background: ${index % 2 === 0 ? '#000' : '#6c757d'}; color: white; padding: 8px 20px; font-size: 18px; 
//                     border: none; border-radius: 10px; cursor: pointer;">
//                     ${sales_type}
//                 </button>
//             `).join('');

//             wrapper.innerHTML = `
//                 <div style="display: flex; justify-content: center; align-items: center; height: 100vh; width: 100vw; 
//                     position: fixed; top: 0; left: 0; background: rgba(0, 0, 0, 0.5); z-index: 1050;">
                    
//                     <div id="sale-type-modal" style="background: white; padding: 30px; border-radius: 10px; 
//                         text-align: center; box-shadow: 0px 0px 20px rgba(0,0,0,0.2);">
                        
//                         <h4 style="margin-bottom: 20px;">What do you want to sell?</h4>
//                         <div style="display: flex; justify-content: center; gap: 40px; padding-top: 10px; padding-bottom: 10px; flex-wrap: wrap;">
//                             ${buttons_html}
//                         </div>
//                     </div>
//                 </div>
//             `;

//             document.body.appendChild(wrapper);

//             // Add event listeners for each button
//             sales_types.forEach((sales_type, index) => {
//                 document.getElementById(`sell_${index}`).addEventListener("click", function() {
//                     frm.set_value("custom_sale_type", sales_type);
//                     toggle_vehicle_fields(frm);
//                     fadeOutAndCloseSaleModal();
//                 });
//             });
//         }
//     });
// }


// // **Smooth Fade-out Effect Before Closing Sale Modal**
// function fadeOutAndCloseSaleModal() {
//     let overlay = document.getElementById("sale-type-overlay");
//     if (overlay) overlay.remove();
//     window.saleTypeDialogActive = false; // Reset flag after selection
// }

// // **Show Sub Sales Type Modal for Any Sales Type**
// function show_sub_sales_type_modal(frm) {
//     if (window.subSaleTypeDialogActive) return; // Prevent multiple popups
//     window.subSaleTypeDialogActive = true;

//     // Fetch Sub Sales Types for the current custom_sale_type
//     frappe.call({
//         method: "autowings_app.api.get_sub_sales_types",
//         args: { sales_type: frm.doc.custom_sale_type },
//         callback: function(response) {
//             let sub_sales_types = response.message || [];

//             // If no sub sales types, prevent proceeding and reset
//             if (sub_sales_types.length === 0) {
//                 frappe.msgprint({
//                     title: __("Configuration Error"),
//                     message: __("No Sub Sales Types found for Sale Type: " + frm.doc.custom_sale_type + ". Please configure in Autowings Naming Series."),
//                     indicator: "red"
//                 });
//                 frm.set_value("custom_sub_sales_type", "");
//                 frm.set_value("naming_series", "");
//                 frm.set_value("custom_sale_type", ""); // Reset custom_sale_type to force re-selection
//                 window.subSaleTypeDialogActive = false;
//                 handle_modal_logic(frm); // Re-run modal logic to show Sale Type modal
//                 return;
//             }

//             // If only one sub sales type, auto-select it
//             if (sub_sales_types.length === 1) {
//                 frm.set_value("custom_sub_sales_type", sub_sales_types[0].sub_sales_type);
//                 frm.set_value("naming_series", sub_sales_types[0].sales_naming_series);
//                 window.subSaleTypeDialogActive = false;
//                 return;
//             }

//             // Create modal for multiple sub sales types
//             let wrapper = document.createElement("div");
//             wrapper.id = "sub-sale-type-overlay";
//             let buttons_html = sub_sales_types.map((entry, index) => `
//                 <button id="sub_sale_type_${index}" class="custom-button"
//                     style="background: ${index % 2 === 0 ? '#000' : '#6c757d'}; color: white; padding: 8px 20px; font-size: 18px; 
//                     border: none; border-radius: 10px; cursor: pointer;">
//                     ${entry.sub_sales_type}
//                 </button>
//             `).join('');

//             wrapper.innerHTML = `
//                 <div style="display: flex; justify-content: center; align-items: center; height: 100vh; width: 100vw; 
//                     position: fixed; top: 0; left: 0; background: rgba(0, 0, 0, 0.5); z-index: 1050;">
                    
//                     <div id="sub-sale-type-modal" style="background: white; padding: 30px; border-radius: 10px; 
//                         text-align: center; box-shadow: 0px 0px 20px rgba(0,0,0,0.2);">
                        
//                         <h4 style="margin-bottom: 20px;">Select Sub Sales Type</h4>
//                         <div style="display: flex; justify-content: center; gap: 40px; padding-top: 10px; padding-bottom: 10px; flex-wrap: wrap;">
//                             ${buttons_html}
//                         </div>
//                     </div>
//                 </div>
//             `;

//             document.body.appendChild(wrapper);

//             // Add event listeners for each button
//             sub_sales_types.forEach((entry, index) => {
//                 document.getElementById(`sub_sale_type_${index}`).addEventListener("click", function() {
//                     frm.set_value("custom_sub_sales_type", entry.sub_sales_type);
//                     frm.set_value("naming_series", entry.sales_naming_series);
//                     fadeOutAndCloseSubSaleModal();
//                 });
//             });
//         }
//     });
// }

// // **Smooth Fade-out Effect Before Closing Sub Sale Modal**
// function fadeOutAndCloseSubSaleModal() {
//     let overlay = document.getElementById("sub-sale-type-overlay");
//     if (overlay) overlay.remove();
//     window.subSaleTypeDialogActive = false; // Reset flag after selection
// }

// // **Hide Vehicle-Specific Fields When "Spare", "Other", or "Service" is Selected**
// // function toggle_vehicle_fields(frm) {
// //     let is_vehicle = frm.doc.custom_sale_type === "Vehicle";
// //     let vehicle_fields = [
// //         "custom_vin",
// //         "custom_rto_office",
// //         "custom_registration_charge",
// //         "custom_insurance_provider",
// //         "custom_insurance_policy",
// //         "custom_insurance_amount",
// //         "custom_finance_provider",
// //         "custom_finance_amount",
// //         "custom_chassis_engine_details",
// //         "custom_rto_details",
// //         "custom_insurance_details",
// //         "custom_financer_details",
// //         "custom_misc_details",
// //         "custom_miscellaneous"
// //     ];

// //     vehicle_fields.forEach(field => {
// //         frm.toggle_display(field, is_vehicle);
// //         if (!is_vehicle) {
// //             frm.set_value(field, ""); // Clear fields when not Vehicle
// //         }
// //     });

// //     frm.set_value("update_stock", is_vehicle ? 1 : 0); // Set update_stock based on sale type
// // }

// // Detect when an item is added to the items table and populate VIN table
// frappe.ui.form.on("Sales Invoice Item", {
//     item_code: function(frm, cdt, cdn) {
//         let row = locals[cdt][cdn];

//         // Ensure VIN table is updated only for Vehicle sales
//         if (frm.doc.custom_sale_type === "Vehicle") {
//             // Check if the item already exists in VIN table to prevent duplicates
//             let exists = frm.doc.custom_vin && frm.doc.custom_vin.some(vin => vin.item === row.item_code);
//             if (!exists) {
//                 let vin_row = frm.add_child("custom_vin");
//                 vin_row.item = row.item_code; // Set item in VIN table
//                 frm.refresh_field("custom_vin");
//             }
//         }
//     }
// });

// // Function to autofill custom_vin table based on item selection
// function populate_vin_table(frm) {
//     frm.clear_table("custom_vin");
//     frm.doc.items.forEach(item => {
//         let exists = frm.doc.custom_vin && frm.doc.custom_vin.some(vin => vin.item === item.item_code);
//         if (!exists) {
//             let row = frm.add_child("custom_vin");
//             row.item = item.item_code;  // Set item field in VIN table
//         }
//     });
//     frm.refresh_field("custom_vin");
// }

frappe.ui.form.on("Sales Invoice", {
    custom_insurance_provider: function(frm) {
        if (frm.doc.custom_insurance_provider) {
            frappe.call({
                method: "autowings_app.custom_scripts.sales_invoice.get_insurance_policies",
                args: { provider: frm.doc.custom_insurance_provider },
                callback: function(response) {
                    let policies = response.message || [];
                    let options = policies.map(policy => ({
                        label: policy.policy_name,
                        value: policy.policy_name
                    }));

                    // Set options for the policy field
                    frm.set_df_property("custom_insurance_policy", "options", options);
                    // Make the policy field mandatory
                    frm.set_df_property("custom_insurance_policy", "reqd", true);
                    frm.refresh_field("custom_insurance_policy");

                    if (options.length === 0) {
                        frm.set_value("custom_insurance_policy", "");
                    }
                }
            });
        } else {
            // Clear options and make the field non-mandatory when no provider is selected
            frm.set_df_property("custom_insurance_policy", "options", []);
            frm.set_df_property("custom_insurance_policy", "reqd", false);
            frm.set_value("custom_insurance_policy", "");
            frm.refresh_field("custom_insurance_policy");
        }
    }
});

frappe.ui.form.on("Sales Invoice", {
    onload: function(frm) {
        // Handle modal logic on form load
        handle_modal_logic(frm);
    },

    refresh: function(frm) {
        // Handle modal logic on refresh
        handle_modal_logic(frm);
        // Show custom_sub_sales_type field only if custom_sale_type is set
        frm.toggle_display("custom_sub_sales_type", !!frm.doc.custom_sale_type);
    },

    custom_sale_type: function(frm) {
        // Make the custom_sale_type field read-only after selection
        frm.set_df_property("custom_sale_type", "read_only", 1);

        // Clear custom_sub_sales_type and naming_series when sale type changes
        frm.set_value("custom_sub_sales_type", "");
        frm.set_value("naming_series", "");

        // Show Sub Sales Type modal since custom_sale_type is now set
        if (frm.doc.custom_sale_type) {
            show_sub_sales_type_modal(frm);
        }

        // Show custom_sub_sales_type field now that custom_sale_type is set
        frm.toggle_display("custom_sub_sales_type", true);

        // Validate item constraints for Vehicle sales
        if (frm.doc.custom_sale_type === "Vehicle") {
            if (frm.doc.items.length > 1) {
                frappe.throw(__("Only one item is allowed in the Items table for Vehicle sales."));
            }
            if (frm.doc.items.length === 1 && frm.doc.items[0].qty > 1) {
                frappe.throw(__("Quantity must be 1 for a Vehicle sale."));
            }
            // Autofill custom_vin table with item details
            populate_vin_table(frm);
        }
    },

    validate: function(frm) {
        // Prevent submission if `custom_sale_type` is not set
        if (!frm.doc.custom_sale_type) {
            enforce_sale_type_selection(frm);
            frappe.throw(__("Please select a Sale Type (Spare, Other, Vehicle, or Service) before saving."));
        }

        // Prevent submission if `custom_sub_sales_type` is not set
        if (!frm.doc.custom_sub_sales_type) {
            frappe.throw(__("Please select a Sub Sales Type."));
        }

        // Additional validation for Vehicle sales
        if (frm.doc.custom_sale_type === "Vehicle" && frm.doc.update_stock) {
            if (!frm.doc.custom_vin || !frm.doc.custom_vin.length) {
                frappe.throw(__("Chassis Number details are required in VIN table for Vehicle sales with update_stock enabled."));
            }
        }
    }
});

// **Handle Modal Logic for Sale Type and Sub Sales Type**
function handle_modal_logic(frm) {
    if (!frm.is_new()) return; // Only handle modals for new documents

    // If custom_sale_type is not set, show the Sale Type modal
    if (!frm.doc.custom_sale_type) {
        enforce_sale_type_selection(frm);
    }
    // If custom_sale_type is set but custom_sub_sales_type is not, show the Sub Sales Type modal
    else if (frm.doc.custom_sale_type && !frm.doc.custom_sub_sales_type) {
        // Ensure custom_sale_type is read-only since it's already set (e.g., via URL)
        frm.set_df_property("custom_sale_type", "read_only", 1);
        // Show custom_sub_sales_type field
        frm.toggle_display("custom_sub_sales_type", true);
        // Show the Sub Sales Type modal
        show_sub_sales_type_modal(frm);
    }
}

// **Enforce Sale Type Selection Modal**
function enforce_sale_type_selection(frm) {
    if (window.saleTypeDialogActive) return; // Prevent multiple popups
    window.saleTypeDialogActive = true;

    // Fetch enabled sales types
    frappe.call({
        method: "autowings_app.api.get_enabled_sales_types",
        args: { company: frm.doc.company },
        callback: function(response) {
            let sales_types = response.message || [];

            // If no sales types, show error and return
            if (sales_types.length === 0) {
                frappe.msgprint({
                    title: __("Configuration Error"),
                    message: __("No enabled Sales Types found for {0}. Please configure in Autowings Naming Series.", [frm.doc.company]),
                    indicator: "red"
                });
                window.saleTypeDialogActive = false;
                return;
            }

            // Create modal with dynamic buttons
            let wrapper = document.createElement("div");
            wrapper.id = "sale-type-overlay";

            // Generate buttons HTML for each sales type
            let buttons_html = sales_types.map((sales_type, index) => `
                <button id="sell_${index}" class="custom-button"
                    style="background: ${index % 2 === 0 ? '#000' : '#6c757d'}; color: white; padding: 8px 20px; font-size: 18px; 
                    border: none; border-radius: 10px; cursor: pointer;">
                    ${sales_type}
                </button>
            `).join('');

            wrapper.innerHTML = `
                <div style="display: flex; justify-content: center; align-items: center; height: 100vh; width: 100vw; 
                    position: fixed; top: 0; left: 0; background: rgba(0, 0, 0, 0.5); z-index: 1050;">
                    
                    <div id="sale-type-modal" style="background: white; padding: 30px; border-radius: 10px; 
                        text-align: center; box-shadow: 0px 0px 20px rgba(0,0,0,0.2);">
                        
                        <h4 style="margin-bottom: 20px;">What do you want to sell?</h4>
                        <div style="display: flex; justify-content: center; gap: 40px; padding-top: 10px; padding-bottom: 10px; flex-wrap: wrap;">
                            ${buttons_html}
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(wrapper);

            // Add event listeners for each button
            sales_types.forEach((sales_type, index) => {
                document.getElementById(`sell_${index}`).addEventListener("click", function() {
                    frm.set_value("custom_sale_type", sales_type);
                    // if custom sales type is "Vehicle" then i want items filtered item group "Vehicles" in itmes childtable
                    if (sales_type === "Vehicle") {
                        frm.set_query("item_code", "items", function() {
                            return {
                                filters: {
                                    item_group: "Vehicles"
                                }
                            };
                        });
                    } else {
                        frm.set_query("item_code", "items", null); // Reset query for other sales types
                    }
                    //  i want this'debit_to', 'Debtors - ' + company_abbr what ever custom_sales type is
                    frappe.call({
                        method: 'frappe.client.get',
                        args: {
                            doctype: 'Company',
                            name: frm.doc.company
                        },
                        callback: function(company_response) {
                            if (company_response.message) {
                                let company_abbr = company_response.message.abbr || 'ZV'; // Fallback to 'ZV' if abbr is not found
                                frm.set_value("debit_to", 'Debtors - ' + company_abbr);
                            }
                        }
                    });

                    fadeOutAndCloseSaleModal();
                });
            });
        }
    });
}

// **Smooth Fade-out Effect Before Closing Sale Modal**
function fadeOutAndCloseSaleModal() {
    let overlay = document.getElementById("sale-type-overlay");
    if (overlay) overlay.remove();
    window.saleTypeDialogActive = false; // Reset flag after selection
}

// **Show Sub Sales Type Modal for Any Sales Type**
function show_sub_sales_type_modal(frm) {
    if (window.subSaleTypeDialogActive) return; // Prevent multiple popups
    window.subSaleTypeDialogActive = true;

    // Fetch Sub Sales Types for the current custom_sale_type
    frappe.call({
        method: "autowings_app.api.get_sub_sales_types",
        args: { sales_type: frm.doc.custom_sale_type, company: frm.doc.company },
        callback: function(response) {
            let sub_sales_types = response.message || [];

            // If no sub sales types, prevent proceeding and reset
            if (sub_sales_types.length === 0) {
                frappe.msgprint({
                    title: __("Configuration Error"),
                    message: __("No Sub Sales Types found for Sale Type: " + frm.doc.custom_sale_type + ". Please configure in Autowings Naming Series."),
                    indicator: "red"
                });
                frm.set_value("custom_sub_sales_type", "");
                frm.set_value("naming_series", "");
                frm.set_value("custom_sale_type", ""); // Reset custom_sale_type to force re-selection
                window.subSaleTypeDialogActive = false;
                handle_modal_logic(frm); // Re-run modal logic to show Sale Type modal
                return;
            }

            // If only one sub sales type, auto-select it
            if (sub_sales_types.length === 1) {
                frm.set_value("custom_sub_sales_type", sub_sales_types[0].sub_sales_type);
                frm.set_value("naming_series", sub_sales_types[0].sales_naming_series);
                window.subSaleTypeDialogActive = false;
                return;
            }

            // Create modal for multiple sub sales types
            let wrapper = document.createElement("div");
            wrapper.id = "sub-sale-type-overlay";
            let buttons_html = sub_sales_types.map((entry, index) => `
                <button id="sub_sale_type_${index}" class="custom-button"
                    style="background: ${index % 2 === 0 ? '#000' : '#6c757d'}; color: white; padding: 8px 20px; font-size: 18px; 
                    border: none; border-radius: 10px; cursor: pointer;">
                    ${entry.sub_sales_type}
                </button>
            `).join('');

            wrapper.innerHTML = `
                <div style="display: flex; justify-content: center; align-items: center; height: 100vh; width: 100vw; 
                    position: fixed; top: 0; left: 0; background: rgba(0, 0, 0, 0.5); z-index: 1050;">
                    
                    <div id="sub-sale-type-modal" style="background: white; padding: 30px; border-radius: 10px; 
                        text-align: center; box-shadow: 0px 0px 20px rgba(0,0,0,0.2);">
                        
                        <h4 style="margin-bottom: 20px;">Select Sub Sales Type</h4>
                        <div style="display: flex; justify-content: center; gap: 40px; padding-top: 10px; padding-bottom: 10px; flex-wrap: wrap;">
                            ${buttons_html}
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(wrapper);

            // Add event listeners for each button
            sub_sales_types.forEach((entry, index) => {
                document.getElementById(`sub_sale_type_${index}`).addEventListener("click", function() {
                    frm.set_value("custom_sub_sales_type", entry.sub_sales_type);
                    frm.set_value("naming_series", entry.sales_naming_series);
                    fadeOutAndCloseSubSaleModal();
                });
            });
        }
    });
}

// **Smooth Fade-out Effect Before Closing Sub Sale Modal**
function fadeOutAndCloseSubSaleModal() {
    let overlay = document.getElementById("sub-sale-type-overlay");
    if (overlay) overlay.remove();
    window.subSaleTypeDialogActive = false; // Reset flag after selection
}

// Detect when an item is added to the items table and populate VIN table
frappe.ui.form.on("Sales Invoice Item", {
    item_code: function(frm, cdt, cdn) {
        let row = locals[cdt][cdn];

        // Ensure VIN table is updated only for Vehicle sales
        if (frm.doc.custom_sale_type === "Vehicle") {
            // Check if the item already exists in VIN table to prevent duplicates
            let exists = frm.doc.custom_vin && frm.doc.custom_vin.some(vin => vin.item === row.item_code);
            if (!exists) {
                let vin_row = frm.add_child("custom_vin");
                vin_row.item = row.item_code; // Set item in VIN table
                frm.refresh_field("custom_vin");
            }
        }
    }
});

// Function to autofill custom_vin table based on item selection
function populate_vin_table(frm) {
    frm.clear_table("custom_vin");
    frm.doc.items.forEach(item => {
        let exists = frm.doc.custom_vin && frm.doc.custom_vin.some(vin => vin.item === item.item_code);
        if (!exists) {
            let row = frm.add_child("custom_vin");
            row.item = item.item_code;  // Set item field in VIN table
        }
    });
    frm.refresh_field("custom_vin");
}


// custom btn for sales invoice items update multiple

// frappe.ui.form.on('Sales Invoice', {
//     onload: function(frm) {
//         // Function to toggle the custom button visibility
//         function toggleUpdateItemsButton() {
//             // Remove existing button if present
//             frm.remove_custom_button(__('Update Items'));

//             // Show button only if custom_sale_type is not "Vehicle" and docstatus is 0
//             if (frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
//                 frm.add_custom_button(__('Update Items'), function() {
//                     // Check if document is not submitted (docstatus === 0)
//                     if (frm.doc.docstatus !== 0) {
//                         frappe.msgprint(__('This action is only available for unsubmitted documents.'));
//                         return;
//                     }

//                     // Check if items exist
//                     if (!frm.doc.items || frm.doc.items.length === 0) {
//                         frappe.msgprint(__('No items found to update.'));
//                         return;
//                     }

//                     // Iterate through items
//                     frm.doc.items.forEach(function(item, index) {
//                         if (item.item_code) {
//                             frappe.call({
//                                 method: 'frappe.client.get',
//                                 args: {
//                                     doctype: 'Item',
//                                     name: item.item_code
//                                 },
//                                 callback: function(response) {
//                                     if (response.message) {
//                                         let item_doc = response.message;
//                                         let row = frm.doc.items[index];
                                        
//                                         // Update item details
//                                         row.item_name = item_doc.item_name || row.item_code;
//                                         row.uom = item_doc.stock_uom || 'Nos';
//                                         row.stock_uom = item_doc.stock_uom || 'Nos';
//                                         row.conversion_factor = 1;
                                        
//                                         // Refresh the items table
//                                         frm.refresh_field('items');
//                                     } else {
//                                         frappe.msgprint(__('Item {0} not found.', [item.item_code]));
//                                     }
//                                 },
//                                 error: function(err) {
//                                     frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
//                                 }
//                             });
//                         }
//                     });
                    
//                     frappe.msgprint(__('Item details updated successfully.'));
//                 }).addClass("btn btn-secondary").css({
//                     "background-color": "#6c757d",
//                     "color": "white",
//                     "font-weight": "bold"
//                 });
//             }
//         }

//         // Call toggle function on load
//         toggleUpdateItemsButton();

//         // Watch for changes in custom_sale_type field
//         frm.fields_dict['custom_sale_type'].$input.on('change', function() {
//             toggleUpdateItemsButton();
//         });
//     },
//     custom_sale_type: function(frm) {
//         // Trigger toggle function when custom_sale_type changes (alternative to $input.on('change'))
//         frm.trigger('onload');
//     }
// });


// working items rate


// frappe.ui.form.on('Sales Invoice', {
//     onload: function(frm) {
//         // Function to toggle the custom button visibility
//         function toggleUpdateItemsButton() {
//             // Remove existing button to prevent duplicates
//             frm.remove_custom_button(__('Update Items'));

//             // Show button if custom_sale_type is not "Vehicle" and docstatus is 0
//             // Treat null/undefined custom_sale_type as valid (not 'Vehicle')
//             if (frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
//                 frm.add_custom_button(__('Update Items'), function() {
//                     // Check if document is not submitted (docstatus === 0)
//                     if (frm.doc.docstatus !== 0) {
//                         frappe.msgprint(__('This action is only available for unsubmitted documents.'));
//                         return;
//                     }

//                     // Check if items exist
//                     if (!frm.doc.items || frm.doc.items.length === 0) {
//                         frappe.msgprint(__('No items found to update.'));
//                         return;
//                     }

//                     // Fetch the company document to get the abbr field
//                     frappe.call({
//                         method: 'frappe.client.get',
//                         args: {
//                             doctype: 'Company',
//                             name: frm.doc.company
//                         },
//                         callback: function(company_response) {
//                             if (company_response.message) {
//                                 let company_abbr = company_response.message.abbr || 'ZV'; // Fallback to 'ZV' if abbr is not found
//                                 let processed_items = 0;
//                                 let total_items = frm.doc.items.length;

//                                 // Iterate through items
//                                 frm.doc.items.forEach(function(item, index) {
//                                     if (item.item_code) {
//                                         // Fetch item details
//                                         frappe.call({
//                                             method: 'frappe.client.get',
//                                             args: {
//                                                 doctype: 'Item',
//                                                 name: item.item_code
//                                             },
//                                             callback: function(item_response) {
//                                                 if (item_response.message) {
//                                                     let item_doc = item_response.message;
//                                                     let row = frm.doc.items[index];

//                                                     // Update item details
//                                                     row.item_name = item_doc.item_name || row.item_code;
//                                                     row.uom = item_doc.stock_uom || 'Nos';
//                                                     row.stock_uom = item_doc.stock_uom || 'Nos';
//                                                     row.conversion_factor = 1;
//                                                     row.income_account = 'Sales - ' + company_abbr;

//                                                     // Fetch item rate from Item Price
//                                                     frappe.call({
//                                                         method: 'frappe.client.get_list',
//                                                         args: {
//                                                             doctype: 'Item Price',
//                                                             filters: {
//                                                                 item_code: item.item_code,
//                                                                 selling: 1,
//                                                                 price_list: frm.doc.selling_price_list || 'Standard Selling'
//                                                             },
//                                                             fields: ['price_list_rate'],
//                                                             limit: 1
//                                                         },
//                                                         callback: function(price_response) {
//                                                             if (price_response.message && price_response.message.length > 0) {
//                                                                 row.rate = flt(price_response.message[0].price_list_rate, 2);
//                                                             } else {
//                                                                 // Fallback to standard_rate from Item
//                                                                 row.rate = flt(item_doc.standard_rate || 0, 2);
//                                                             }

//                                                             // Recalculate amount (rate * qty)
//                                                             row.amount = flt(row.rate * row.qty, 2);

//                                                             // Refresh the items table
//                                                             frm.refresh_field('items');

//                                                             // Trigger rate and amount updates
//                                                             frm.script_manager.trigger('rate', row.doctype, row.name);
//                                                             frm.script_manager.trigger('qty', row.doctype, row.name);

//                                                             processed_items++;
//                                                             if (processed_items === total_items) {
//                                                                 // Recalculate totals for the entire document
//                                                                 frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                                 frappe.msgprint(__('Item details updated successfully.'));
//                                                             }
//                                                         },
//                                                         error: function(err) {
//                                                             frappe.msgprint(__('Error fetching price for item {0}. Using standard rate.', [item.item_code]));
//                                                             row.rate = flt(item_doc.standard_rate || 0, 2);
//                                                             row.amount = flt(row.rate * row.qty, 2);
//                                                             frm.refresh_field('items');
//                                                             frm.script_manager.trigger('rate', row.doctype, row.name);
//                                                             frm.script_manager.trigger('qty', row.doctype, row.name);

//                                                             processed_items++;
//                                                             if (processed_items === total_items) {
//                                                                 frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                                 frappe.msgprint(__('Item details updated successfully.'));
//                                                             }
//                                                         }
//                                                     });
//                                                 } else {
//                                                     frappe.msgprint(__('Item {0} not found.', [item.item_code]));
//                                                     processed_items++;
//                                                     if (processed_items === total_items) {
//                                                         frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                         frappe.msgprint(__('Item details updated successfully.'));
//                                                     }
//                                                 }
//                                             },
//                                             error: function(err) {
//                                                 frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
//                                                 processed_items++;
//                                                 if (processed_items === total_items) {
//                                                     frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                     frappe.msgprint(__('Item details updated successfully.'));
//                                                 }
//                                             }
//                                         });
//                                     } else {
//                                         processed_items++;
//                                         if (processed_items === total_items) {
//                                             frm.script_manager.trigger('calculate_taxes_and_totals');
//                                             frappe.msgprint(__('Item details updated successfully.'));
//                                         }
//                                     }
//                                 });
//                             } else {
//                                 frappe.msgprint(__('Company {0} not found.', [frm.doc.company]));
//                             }
//                         },
//                         error: function(err) {
//                             frappe.msgprint(__('Error fetching company details for {0}.', [frm.doc.company]));
//                         }
//                     });
//                 }).addClass("btn btn-secondary").css({
//                     "background-color": "#6c757d",
//                     "color": "white",
//                     "font-weight": "bold"
//                 });
//             }
//         }

//         // Call toggle function on load
//         toggleUpdateItemsButton();

//         // Watch for changes in custom_sale_type field
//         frm.fields_dict['custom_sale_type'].$input.on('change', function() {
//             toggleUpdateItemsButton();
//         });

//         // Watch for changes in customer field
//         frm.fields_dict['customer'].$input.on('change', function() {
//             toggleUpdateItemsButton();
//         });

//         // Watch for changes in docstatus (e.g., on save or submit)
//         frm.on('refresh', function() {
//             toggleUpdateItemsButton();
//         });
//     },
//     custom_sale_type: function(frm) {
//         // Trigger toggle function when custom_sale_type changes
//         toggleUpdateItemsButton();
//     },
//     customer: function(frm) {
//         // Trigger toggle function when customer changes
//         toggleUpdateItemsButton();
//     }
// });

// // Define toggleUpdateItemsButton globally to reuse in multiple triggers
// function toggleUpdateItemsButton(frm) {
//     // Remove existing button to prevent duplicates
//     frm.remove_custom_button(__('Update Items'));

//     // Show button if custom_sale_type is not "Vehicle" and docstatus is 0
//     if (frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
//         frm.add_custom_button(__('Update Items'), function() {
//             // Same button logic as above (omitted for brevity, copy from onload if needed)
//             if (frm.doc.docstatus !== 0) {
//                 frappe.msgprint(__('This action is only available for unsubmitted documents.'));
//                 return;
//             }
//             if (!frm.doc.items || frm.doc.items.length === 0) {
//                 frappe.msgprint(__('No items found to update.'));
//                 return;
//             }
//             frappe.call({
//                 method: 'frappe.client.get',
//                 args: {
//                     doctype: 'Company',
//                     name: frm.doc.company
//                 },
//                 callback: function(company_response) {
//                     if (company_response.message) {
//                         let company_abbr = company_response.message.abbr || 'ZV';
//                         let processed_items = 0;
//                         let total_items = frm.doc.items.length;
//                         frm.doc.items.forEach(function(item, index) {
//                             if (item.item_code) {
//                                 frappe.call({
//                                     method: 'frappe.client.get',
//                                     args: {
//                                         doctype: 'Item',
//                                         name: item.item_code
//                                     },
//                                     callback: function(item_response) {
//                                         if (item_response.message) {
//                                             let item_doc = item_response.message;
//                                             let row = frm.doc.items[index];
//                                             row.item_name = item_doc.item_name || row.item_code;
//                                             row.uom = item_doc.stock_uom || 'Nos';
//                                             row.stock_uom = item_doc.stock_uom || 'Nos';
//                                             row.conversion_factor = 1;
//                                             row.income_account = 'Sales - ' + company_abbr;
//                                             frappe.call({
//                                                 method: 'frappe.client.get_list',
//                                                 args: {
//                                                     doctype: 'Item Price',
//                                                     filters: {
//                                                         item_code: item.item_code,
//                                                         selling: 1,
//                                                         price_list: frm.doc.selling_price_list || 'Standard Selling'
//                                                     },
//                                                     fields: ['price_list_rate'],
//                                                     limit: 1
//                                                 },
//                                                 callback: function(price_response) {
//                                                     if (price_response.message && price_response.message.length > 0) {
//                                                         row.rate = flt(price_response.message[0].price_list_rate, 2);
//                                                     } else {
//                                                         row.rate = flt(item_doc.standard_rate || 0, 2);
//                                                     }
//                                                     row.amount = flt(row.rate * row.qty, 2);
//                                                     frm.refresh_field('items');
//                                                     frm.script_manager.trigger('rate', row.doctype, row.name);
//                                                     frm.script_manager.trigger('qty', row.doctype, row.name);
//                                                     processed_items++;
//                                                     if (processed_items === total_items) {
//                                                         frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                         frappe.msgprint(__('Item details updated successfully.'));
//                                                     }
//                                                 },
//                                                 error: function(err) {
//                                                     frappe.msgprint(__('Error fetching price for item {0}. Using standard rate.', [item.item_code]));
//                                                     row.rate = flt(item_doc.standard_rate || 0, 2);
//                                                     row.amount = flt(row.rate * row.qty, 2);
//                                                     frm.refresh_field('items');
//                                                     frm.script_manager.trigger('rate', row.doctype, row.name);
//                                                     frm.script_manager.trigger('qty', row.doctype, row.name);
//                                                     processed_items++;
//                                                     if (processed_items === total_items) {
//                                                         frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                         frappe.msgprint(__('Item details updated successfully.'));
//                                                     }
//                                                 }
//                                             });
//                                         } else {
//                                             frappe.msgprint(__('Item {0} not found.', [item.item_code]));
//                                             processed_items++;
//                                             if (processed_items === total_items) {
//                                                 frm.script_manager.trigger('calculate_taxes_and_totals');
//                                                 frappe.msgprint(__('Item details updated successfully.'));
//                                             }
//                                         }
//                                     },
//                                     error: function(err) {
//                                         frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
//                                         processed_items++;
//                                         if (processed_items === total_items) {
//                                             frm.script_manager.trigger('calculate_taxes_and_totals');
//                                             frappe.msgprint(__('Item details updated successfully.'));
//                                         }
//                                     }
//                                 });
//                             } else {
//                                 processed_items++;
//                                 if (processed_items === total_items) {
//                                     frm.script_manager.trigger('calculate_taxes_and_totals');
//                                     frappe.msgprint(__('Item details updated successfully.'));
//                                 }
//                             }
//                         });
//                     } else {
//                         frappe.msgprint(__('Company {0} not found.', [frm.doc.company]));
//                     }
//                 },
//                 error: function(err) {
//                     frappe.msgprint(__('Error fetching company details for {0}.', [frm.doc.company]));
//                 }
//             });
//         }).addClass("btn btn-secondary").css({
//             "background-color": "#6c757d",
//             "color": "white",
//             "font-weight": "bold"
//         });
//     }
// }



// ------




// frappe.ui.form.on('Sales Invoice', {
//     onload: function(frm) {
//         // Function to toggle the custom button visibility
//         function toggleUpdateItemsButton() {
//             // Remove existing button if present
//             frm.remove_custom_button(__('Update Items'));

//             // Show button only if custom_sale_type is not "Vehicle" and docstatus is 0
//             if (frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
//                 frm.add_custom_button(__('Update Items'), function() {
//                     // Check if document is not submitted (docstatus === 0)
//                     if (frm.doc.docstatus !== 0) {
//                         frappe.msgprint(__('This action is only available for unsubmitted documents.'));
//                         return;
//                     }

//                     // Check if items exist
//                     if (!frm.doc.items || frm.doc.items.length === 0) {
//                         frappe.msgprint(__('No items found to update.'));
//                         return;
//                     }

//                     // Fetch the company document to get the abbr field
//                     frappe.call({
//                         method: 'frappe.client.get',
//                         args: {
//                             doctype: 'Company',
//                             name: frm.doc.company
//                         },
//                         callback: function(company_response) {
//                             if (company_response.message) {
//                                 let company_abbr = company_response.message.abbr || 'ZV'; // Fallback to 'ZV' if abbr is not found

//                                 // Iterate through items
//                                 frm.doc.items.forEach(function(item, index) {
//                                     if (item.item_code) {
//                                         frappe.call({
//                                             method: 'frappe.client.get',
//                                             args: {
//                                                 doctype: 'Item',
//                                                 name: item.item_code
//                                             },
//                                             callback: function(response) {
//                                                 if (response.message) {
//                                                     let item_doc = response.message;
//                                                     let row = frm.doc.items[index];
                                                    
//                                                     // Update item details
//                                                     row.item_name = item_doc.item_name || row.item_code;
//                                                     row.uom = item_doc.stock_uom || 'Nos';
//                                                     row.stock_uom = item_doc.stock_uom || 'Nos';
//                                                     row.conversion_factor = 1;
//                                                     row.income_account = 'Sales - ' + company_abbr; // Set income_account to "Sales - ZV"
                                                    
//                                                     // Refresh the items table
//                                                     frm.refresh_field('items');
//                                                 } else {
//                                                     frappe.msgprint(__('Item {0} not found.', [item.item_code]));
//                                                 }
//                                             },
//                                             error: function(err) {
//                                                 frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
//                                             }
//                                         });
//                                     }
//                                 });

//                                 // Show success message
//                                 frappe.msgprint(__('Item details updated successfully.'));
//                             } else {
//                                 frappe.msgprint(__('Company {0} not found.', [frm.doc.company]));
//                             }
//                         },
//                         error: function(err) {
//                             frappe.msgprint(__('Error fetching company details for {0}.', [frm.doc.company]));
//                         }
//                     });
//                 }).addClass("btn btn-secondary").css({
//                     "background-color": "#6c757d",
//                     "color": "white",
//                     "font-weight": "bold"
//                 });
//             }
//         }

//         // Call toggle function on load
//         toggleUpdateItemsButton();

//         // Watch for changes in custom_sale_type field
//         frm.fields_dict['custom_sale_type'].$input.on('change', function() {
//             toggleUpdateItemsButton();
//         });
//     },
//     custom_sale_type: function(frm) {
//         // Trigger toggle function when custom_sale_type changes (alternative to $input.on('change'))
//         frm.trigger('onload');
//     }
// });

frappe.ui.form.on('Sales Invoice', {
    onload: function(frm) {
        // Function to toggle the custom button visibility
        function toggleUpdateItemsButton() {
            // Only remove the button if conditions for hiding are met
            if (frm.doc.custom_sale_type === 'Vehicle' || frm.doc.docstatus !== 0) {
                frm.remove_custom_button(__('Update Items'));
                return;
            }

            // Add or update the button if conditions are met
            if (frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
                frm.remove_custom_button(__('Update Items')); // Ensure no duplicate buttons
                frm.add_custom_button(__('Update Items'), function() {
                    // Check if document is not submitted (docstatus === 0)
                    if (frm.doc.docstatus !== 0) {
                        frappe.msgprint(__('This action is only available for unsubmitted documents.'));
                        return;
                    }

                    // Check if items exist
                    if (!frm.doc.items || frm.doc.items.length === 0) {
                        frappe.msgprint(__('No items found to update.'));
                        return;
                    }

                    // Fetch the company document to get the abbr field and customer document for debit_to
                    frappe.call({
                        method: 'frappe.client.get',
                        args: {
                            doctype: 'Company',
                            name: frm.doc.company
                        },
                        callback: function(company_response) {
                            if (company_response.message) {
                                let company_abbr = company_response.message.abbr || 'ZV'; // Fallback to 'ZV' if abbr is not found

                                // Fetch customer document to get default receivable account
                                frappe.call({
                                    method: 'frappe.client.get',
                                    args: {
                                        doctype: 'Customer',
                                        name: frm.doc.customer
                                    },
                                    callback: function(customer_response) {
                                        if (customer_response.message) {
                                            // Set debit_to to customer's default receivable account
                                            frm.set_value('debit_to', customer_response.message.default_receivable_account || 'Debtors - ' + company_abbr);
                                        } else {
                                            frappe.msgprint(__('Customer {0} not found. Defaulting debit_to to Debtors - {1}.', [frm.doc.customer, company_abbr]));
                                            frm.set_value('debit_to', 'Debtors - ' + company_abbr);
                                        }

                                        // Iterate through items
                                        frm.doc.items.forEach(function(item, index) {
                                            if (item.item_code) {
                                                frappe.call({
                                                    method: 'frappe.client.get',
                                                    args: {
                                                        doctype: 'Item',
                                                        name: item.item_code
                                                    },
                                                    callback: function(response) {
                                                        if (response.message) {
                                                            let item_doc = response.message;
                                                            let row = frm.doc.items[index];
                                                            
                                                            // Update item details
                                                            row.item_name = item_doc.item_name || row.item_code;
                                                            row.uom = item_doc.stock_uom || 'Nos';
                                                            row.stock_uom = item_doc.stock_uom || 'Nos';
                                                            row.conversion_factor = 1;
                                                            row.income_account = 'Sales - ' + company_abbr;

                                                            // Fetch item rate from Item Price
                                                            frappe.call({
                                                                method: 'frappe.client.get_list',
                                                                args: {
                                                                    doctype: 'Item Price',
                                                                    filters: {
                                                                        item_code: item.item_code,
                                                                        selling: 1,
                                                                        price_list: frm.doc.selling_price_list || 'Standard Selling'
                                                                    },
                                                                    fields: ['price_list_rate'],
                                                                    limit: 1
                                                                },
                                                                callback: function(price_response) {
                                                                    if (price_response.message && price_response.message.length > 0) {
                                                                        row.rate = price_response.message[0].price_list_rate || 0;
                                                                    } else {
                                                                        row.rate = item_doc.standard_rate || 0;
                                                                        frappe.msgprint(__('No selling price found for item {0}. Using standard rate or 0.', [item.item_code]));
                                                                    }
                                                                    frm.refresh_field('items');
                                                                },
                                                                error: function(err) {
                                                                    frappe.msgprint(__('Error fetching price for item {0}.', [item.item_code]));
                                                                    frm.refresh_field('items');
                                                                }
                                                            });
                                                        } else {
                                                            frappe.msgprint(__('Item {0} not found.', [item.item_code]));
                                                        }
                                                    },
                                                    error: function(err) {
                                                        frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
                                                    }
                                                });
                                            }
                                        });

                                        // Show success message
                                        frappe.msgprint(__('Item details and debit_to updated successfully.'));
                                    },
                                    error: function(err) {
                                        frappe.msgprint(__('Error fetching customer details for {0}.', [frm.doc.customer]));
                                        frm.set_value('debit_to', 'Debtors - ' + company_abbr);
                                        frm.doc.items.forEach(function(item, index) {
                                            if (item.item_code) {
                                                frappe.call({
                                                    method: 'frappe.client.get',
                                                    args: {
                                                        doctype: 'Item',
                                                        name: item.item_code
                                                    },
                                                    callback: function(response) {
                                                        if (response.message) {
                                                            let item_doc = response.message;
                                                            let row = frm.doc.items[index];
                                                            
                                                            // Update item details
                                                            row.item_name = item_doc.item_name || row.item_code;
                                                            row.uom = item_doc.stock_uom || 'Nos';
                                                            row.stock_uom = item_doc.stock_uom || 'Nos';
                                                            row.conversion_factor = 1;
                                                            row.income_account = 'Sales - ' + company_abbr;

                                                            // Fetch item rate from Item Price
                                                            frappe.call({
                                                                method: 'frappe.client.get_list',
                                                                args: {
                                                                    doctype: 'Item Price',
                                                                    filters: {
                                                                        item_code: item.item_code,
                                                                        selling: 1,
                                                                        price_list: frm.doc.selling_price_list || 'Standard Selling'
                                                                    },
                                                                    fields: ['price_list_rate'],
                                                                    limit: 1
                                                                },
                                                                callback: function(price_response) {
                                                                    if (price_response.message && price_response.message.length > 0) {
                                                                        row.rate = price_response.message[0].price_list_rate || 0;
                                                                    } else {
                                                                        row.rate = item_doc.standard_rate || 0;
                                                                        frappe.msgprint(__('No selling price found for item {0}. Using standard rate or 0.', [item.item_code]));
                                                                    }
                                                                    frm.refresh_field('items');
                                                                },
                                                                error: function(err) {
                                                                    frappe.msgprint(__('Error fetching price for item {0}.', [item.item_code]));
                                                                    frm.refresh_field('items');
                                                                }
                                                            });
                                                        } else {
                                                            frappe.msgprint(__('Item {0} not found.', [item.item_code]));
                                                        }
                                                    },
                                                    error: function(err) {
                                                        frappe.msgprint(__('Error fetching details for item {0}.', [item.item_code]));
                                                    }
                                                });
                                            }
                                        });
                                        frappe.msgprint(__('Item details updated, but debit_to may need manual review.'));
                                    }
                                });
                            } else {
                                frappe.msgprint(__('Company {0} not found.', [frm.doc.company]));
                            }
                        },
                        error: function(err) {
                            frappe.msgprint(__('Error fetching company details for {0}.', [frm.doc.company]));
                        }
                    });
                }).addClass("btn btn-secondary").css({
                    "background-color": "#6c757d",
                    "color": "white",
                    "font-weight": "bold"
                });
            }
        }

        // Call toggle function on load
        toggleUpdateItemsButton();

        // Watch for changes in custom_sale_type field
        frm.fields_dict['custom_sale_type'].$input.on('change', function() {
            toggleUpdateItemsButton();
        });

        // Watch for changes in customer field
        frm.fields_dict['customer'].$input.on('change', function() {
            // Only call toggle if custom_sale_type is already set and not Vehicle
            if (frm.doc.custom_sale_type && frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
                toggleUpdateItemsButton();
            }
        });
    },
    custom_sale_type: function(frm) {
        // Trigger toggle function when custom_sale_type changes
        toggleUpdateItemsButton();
    },
    customer: function(frm) {
        // Trigger toggle function when customer changes
        if (frm.doc.custom_sale_type && frm.doc.custom_sale_type !== 'Vehicle' && frm.doc.docstatus === 0) {
            toggleUpdateItemsButton();
        }
    }
});

// for checkbox rsa and extended warranty applied
frappe.ui.form.on("Sales Invoice", {
    refresh: function(frm) {
        // Set both checkboxes as read-only by default
        frm.set_df_property("custom_road_side_assistance", "read_only", 1);
        frm.set_df_property("custom_is_extended_warranty", "read_only", 1);
        // Trigger the logic to check conditions on form load
        update_checkbox_state(frm, "custom_road_side_assistance", "custom_rsa_provider", "custom_rsa_amount");
        update_checkbox_state(frm, "custom_is_extended_warranty", "custom_extended_warranty_provider", "custom_extended_warranty_amount");
    },
    
    custom_rsa_provider: function(frm) {
        // Update road side assistance checkbox state when custom_rsa_provider changes
        update_checkbox_state(frm, "custom_road_side_assistance", "custom_rsa_provider", "custom_rsa_amount");
    },
    
    custom_rsa_amount: function(frm) {
        // Update road side assistance checkbox state when custom_rsa_amount changes
        update_checkbox_state(frm, "custom_road_side_assistance", "custom_rsa_provider", "custom_rsa_amount");
    },
    
    custom_extended_warranty_provider: function(frm) {
        // Update extended warranty checkbox state when custom_extended_warranty_provider changes
        update_checkbox_state(frm, "custom_is_extended_warranty", "custom_extended_warranty_provider", "custom_extended_warranty_amount");
    },
    
    custom_extended_warranty_amount: function(frm) {
        // Update extended warranty checkbox state when custom_extended_warranty_amount changes
        update_checkbox_state(frm, "custom_is_extended_warranty", "custom_extended_warranty_provider", "custom_extended_warranty_amount");
    }
});

// Function to update the state of a checkbox based on provider and amount fields
function update_checkbox_state(frm, checkbox_field, provider_field, amount_field) {
    // Check if provider has a value and amount is greater than 0
    const has_provider = frm.doc[provider_field] && frm.doc[provider_field] !== "";
    const has_valid_amount = frm.doc[amount_field] && frm.doc[amount_field] > 0;
    
    // Enable checkbox (not read-only) if both conditions are met, otherwise disable it
    frm.set_df_property(checkbox_field, "read_only", !(has_provider && has_valid_amount));
}



// sales invoice for job card
frappe.ui.form.on("Sales Invoice", {
    refresh: function(frm) {
        // Set properties based on custom_sale_type
        if (frm.doc.custom_sale_type === "Service") {
            frm.set_df_property("custom_job_card_id", "reqd", 1);
            frm.set_value("update_stock", 0);
            frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
            frm.refresh_field("update_stock");
            frm.refresh_field("debit_to");
        } else {
            frm.set_df_property("custom_job_card_id", "reqd", 0);
        }
    },

    custom_sale_type: function(frm) {
        // Handle changes to custom_sale_type
        if (frm.doc.custom_sale_type === "Service") {
            frm.set_df_property("custom_job_card_id", "reqd", 1);
            frm.set_value("update_stock", 0);
            frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
            frm.refresh_field("update_stock");
            frm.refresh_field("debit_to");
        } else {
            frm.set_df_property("custom_job_card_id", "reqd", 0);
            frm.set_value("custom_job_card_id", "");
            frm.set_value("customer", "");
            frm.set_df_property("customer", "read_only", 0);
            frm.clear_table("items");
            frm.refresh_field("items");
            frm.refresh_field("custom_job_card_id");
            frm.refresh_field("customer");
        }
    },

    custom_job_card_id: function(frm) {
        if (frm.doc.custom_sale_type === "Service" && frm.doc.custom_job_card_id) {
            // Set default fields for Service type
            frm.set_value("update_stock", 0);
            frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
            frm.refresh_field("update_stock");
            frm.refresh_field("debit_to");

            // Fetch AW Job Card
            frappe.call({
                method: "frappe.client.get",
                args: {
                    doctype: "AW Job Card",
                    name: frm.doc.custom_job_card_id
                },
                callback: function(response) {
                    if (response.message) {
                        const job_card = response.message;

                        // Set customer from AW Job Card
                        frm.set_value("customer", job_card.customer || "");
                        frm.set_df_property("customer", "read_only", job_card.customer ? 1 : 0);
                        frm.refresh_field("customer");

                        // Clear existing items
                        frm.clear_table("items");

                        // Fetch company abbreviation
                        frappe.call({
                            method: "frappe.client.get_value",
                            args: {
                                doctype: "Company",
                                filters: { name: frm.doc.company },
                                fieldname: "abbr"
                            },
                            callback: function(company_response) {
                                let company_abbr = company_response.message.abbr || "A";

                                // Track added items to avoid duplicates
                                let added_items = new Set();

                                // Add items from AW Job Card where required_qty > 0
                                if (job_card.items && job_card.items.length > 0) {
                                    let item_count = job_card.items.filter(item => item.required_qty > 0).length;
                                    if (item_count === 0) {
                                        // No items with required_qty > 0, add labour charges directly
                                        add_labour_charges(frm, job_card, company_abbr, added_items);
                                        return;
                                    }

                                    job_card.items
                                        .filter(item => item.required_qty > 0)
                                        .forEach(item => {
                                            // Fetch rate from Item Price
                                            frappe.call({
                                                method: "frappe.client.get_value",
                                                args: {
                                                    doctype: "Item Price",
                                                    filters: {
                                                        item_code: item.item_code,
                                                        selling: 1
                                                    },
                                                    fieldname: "price_list_rate"
                                                },
                                                callback: function(price_response) {
                                                    let item_key = `${item.item_code}_${item.name}`;
                                                    if (!added_items.has(item_key)) {
                                                        let item_row = frm.add_child("items");
                                                        item_row.item_code = item.item_code;
                                                        item_row.item_name = item.item_name;
                                                        item_row.description = item.description || item.item_name;
                                                        item_row.qty = item.required_qty;
                                                        item_row.uom = item.stock_uom;
                                                        item_row.stock_uom = item.stock_uom;
                                                        item_row.conversion_factor = 1;
                                                        item_row.rate = price_response.message && price_response.message.price_list_rate ? price_response.message.price_list_rate : 0;
                                                        item_row.amount = item_row.qty * item_row.rate;
                                                        item_row.warehouse = item.source_warehouse || `Stores - ${company_abbr}`;
                                                        item_row.income_account = `Sales - ${company_abbr}`;
                                                        item_row.cost_center = `Main - ${company_abbr}`;
                                                        item_row.job_card = job_card.name;
                                                        added_items.add(item_key);
                                                    }

                                                    // Decrease item_count and add labour charges when all items are processed
                                                    item_count--;
                                                    if (item_count === 0) {
                                                        add_labour_charges(frm, job_card, company_abbr, added_items);
                                                    }
                                                },
                                                error: function(err) {
                                                    frappe.log_error(
                                                        `Failed to fetch Item Price for ${item.item_code} in Job Card ${frm.doc.custom_job_card_id}: ${err.message || JSON.stringify(err)}`,
                                                        "Sales Invoice Item Price Fetch"
                                                    );
                                                    let item_key = `${item.item_code}_${item.name}`;
                                                    if (!added_items.has(item_key)) {
                                                        let item_row = frm.add_child("items");
                                                        item_row.item_code = item.item_code;
                                                        item_row.item_name = item.item_name;
                                                        item_row.description = item.description || item.item_name;
                                                        item_row.qty = item.required_qty;
                                                        item_row.uom = item.stock_uom;
                                                        item_row.stock_uom = item.stock_uom;
                                                        item_row.conversion_factor = 1;
                                                        item_row.rate = 0; // Fallback to 0 if Item Price fetch fails
                                                        item_row.amount = item_row.qty * item_row.rate;
                                                        item_row.warehouse = item.source_warehouse || `Stores - ${company_abbr}`;
                                                        item_row.income_account = `Sales - ${company_abbr}`;
                                                        item_row.cost_center = `Main - ${company_abbr}`;
                                                        item_row.job_card = job_card.name;
                                                        added_items.add(item_key);
                                                    }

                                                    // Decrease item_count and add labour charges when all items are processed
                                                    item_count--;
                                                    if (item_count === 0) {
                                                        add_labour_charges(frm, job_card, company_abbr, added_items);
                                                    }
                                                }
                                            });
                                        });
                                } else {
                                    // No items, add labour charges directly
                                    add_labour_charges(frm, job_card, company_abbr, added_items);
                                }
                            },
                            error: function(err) {
                                frappe.msgprint({
                                    title: __("Error"),
                                    indicator: "red",
                                    message: __("Failed to fetch company abbreviation: {0}", [err.message || JSON.stringify(err)])
                                });
                                frm.clear_table("items");
                                frm.refresh_field("items");
                            }
                        });
                    } else {
                        frappe.msgprint({
                            title: __("Error"),
                            indicator: "red",
                            message: __("Job Card {0} not found.", [frm.doc.custom_job_card_id])
                        });
                        frm.set_value("customer", "");
                        frm.set_df_property("customer", "read_only", 0);
                        frm.clear_table("items");
                        frm.refresh_field("items");
                        frm.refresh_field("customer");
                    }
                },
                error: function(err) {
                    frappe.msgprint({
                        title: __("Error"),
                        indicator: "red",
                        message: __("Failed to fetch Job Card {0}: {1}", [frm.doc.custom_job_card_id, err.message || JSON.stringify(err)])
                    });
                    frm.set_value("customer", "");
                    frm.set_df_property("customer", "read_only", 0);
                    frm.clear_table("items");
                    frm.refresh_field("items");
                    frm.refresh_field("customer");
                }
            });
        } else if (frm.doc.custom_sale_type === "Service" && !frm.doc.custom_job_card_id) {
            frm.set_value("customer", "");
            frm.set_df_property("customer", "read_only", 0);
            frm.clear_table("items");
            frm.refresh_field("customer");
            frm.refresh_field("items");
            frm.set_value("update_stock", 0);
            frm.refresh_field("update_stock");
        }
    },

    // before_submit: function(frm) {
    //     if (frm.doc.custom_sale_type === "Service") {
    //         if (!frm.doc.custom_job_card_id) {
    //             frappe.msgprint({
    //                 title: __("Error"),
    //                 indicator: "red",
    //                 message: __("Job Card ID is mandatory for Service Sales Invoice.")
    //             });
    //             frappe.validated = false;
    //             return;
    //         }

    //         frm.set_value("update_stock", 0);
    //         frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
    //         frm.refresh_field("update_stock");
    //         frm.refresh_field("debit_to");

    //         // Update AW Job Card status to Close and set sales_invoice
    //         frappe.call({
    //             method: "frappe.client.set_value",
    //             args: {
    //                 doctype: "AW Job Card",
    //                 name: frm.doc.custom_job_card_id,
    //                 fieldname: {
    //                     status: "Close",
    //                     sales_invoice: frm.doc.name
    //                 }
    //             },
    //             freeze: true,
    //             freeze_message: __("Updating Job Card status..."),
    //             callback: function() {
    //                 frappe.msgprint({
    //                     title: __("Success"),
    //                     indicator: "green",
    //                     message: __("Job Card {0} updated to Close.", [frm.doc.custom_job_card_id])
    //                 });
    //             },
    //             error: function(err) {
    //                 frappe.log_error(
    //                     `Failed to update Job Card ${frm.doc.custom_job_card_id} status: ${err.message || JSON.stringify(err)}`,
    //                     "Sales Invoice Job Card Update"
    //                 );
    //                 frappe.msgprint({
    //                     title: __("Error"),
    //                     indicator: "red",
    //                     message: __("Failed to update Job Card {0}: {1}", [frm.doc.custom_job_card_id, err.message || JSON.stringify(err)])
    //                 });
    //                 frappe.validated = false;
    //             }
    //         });
    //     }
    // }
    before_submit: function(frm) {
    if (frm.doc.custom_sale_type === "Service") {
        if (!frm.doc.custom_job_card_id) {
            frappe.msgprint({
                title: __("Error"),
                indicator: "red",
                message: __("Job Card ID is mandatory for Service Sales Invoice.")
            });
            frappe.validated = false;
            return;
        }

        frm.set_value("update_stock", 0);
        frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
        frm.refresh_field("update_stock");
        frm.refresh_field("debit_to");

        // Update AW Job Card status to Close and set sales_invoice, then create Service Feedback
        frappe.call({
            method: "frappe.client.set_value",
            args: {
                doctype: "AW Job Card",
                name: frm.doc.custom_job_card_id,
                fieldname: {
                    status: "Close",
                    sales_invoice: frm.doc.name
                }
            },
            freeze: true,
            freeze_message: __("Updating Job Card status and creating Service Feedback..."),
            callback: function(r) {
                if (r.message) {
                    // Trigger Service Feedback creation
                    frappe.call({
                        method: "autowings_app.custom_scripts.service_feedback_creation.create_service_feedback_on_job_card_close",
                        args: {
                            doc: r.message  // Pass the updated doc if returned
                        },
                        callback: function(r2) {
                            if (!r2.exc) {
                                frappe.msgprint({
                                    title: __("Success"),
                                    indicator: "green",
                                    message: __("Job Card {0} updated to Close and Service Feedback created.", [frm.doc.custom_job_card_id])
                                });
                            }
                        },
                        error: function(err) {
                            frappe.log_error(
                                `Failed to create Service Feedback for Job Card ${frm.doc.custom_job_card_id}: ${err.message || JSON.stringify(err)}`,
                                "Service Feedback Creation"
                            );
                            frappe.msgprint({
                                title: __("Error"),
                                indicator: "red",
                                message: __("Failed to create Service Feedback for Job Card {0}: {1}", [frm.doc.custom_job_card_id, err.message || JSON.stringify(err)])
                            });
                        }
                    });
                }
            },
            error: function(err) {
                frappe.log_error(
                    `Failed to update Job Card ${frm.doc.custom_job_card_id} status: ${err.message || JSON.stringify(err)}`,
                    "Sales Invoice Job Card Update"
                );
                frappe.msgprint({
                    title: __("Error"),
                    indicator: "red",
                    message: __("Failed to update Job Card {0}: {1}", [frm.doc.custom_job_card_id, err.message || JSON.stringify(err)])
                });
                frappe.validated = false;
            }
        });
    }
}
});

// Helper function to add labour charges
function add_labour_charges(frm, job_card, company_abbr, added_items) {
    if (job_card.labour_charges && job_card.labour_charges.length > 0) {
        job_card.labour_charges.forEach(labour => {
            let item_key = `${labour.items}_labour_${labour.name}`;
            if (!added_items.has(item_key)) {
                let item_row = frm.add_child("items");
                item_row.item_code = labour.items;
                item_row.item_name = labour.items;
                item_row.description = labour.items;
                item_row.qty = 1;
                item_row.uom = "Nos";
                item_row.stock_uom = "Nos";
                item_row.conversion_factor = 1;
                item_row.rate = labour.rate_included_tax || labour.rate || 0;
                item_row.amount = item_row.qty * item_row.rate;
                item_row.warehouse = `Stores - ${company_abbr}`;
                item_row.income_account = `Sales - ${company_abbr}`;
                item_row.cost_center = `Main - ${company_abbr}`;
                item_row.job_card = job_card.name;
                added_items.add(item_key);
            }
        });
        frm.refresh_field("items");
    }
}

// frappe.ui.form.on("Sales Invoice", {
//     refresh: function(frm) {
//         if (frm.doc.custom_sale_type === "Service") {
//             frm.set_df_property("custom_job_card_id", "reqd", 1);
//             frm.set_value("update_stock", 0);
//             frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
//             frm.refresh_field("update_stock");
//             frm.refresh_field("debit_to");
//         } else {
//             frm.set_df_property("custom_job_card_id", "reqd", 0);
//         }
//     },

//     custom_sale_type: function(frm) {
//         if (frm.doc.custom_sale_type === "Service") {
//             frm.set_df_property("custom_job_card_id", "reqd", 1);
//             frm.set_value("update_stock", 0);
//             frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
//             frm.refresh_field("update_stock");
//             frm.refresh_field("debit_to");
//         } else {
//             frm.set_df_property("custom_job_card_id", "reqd", 0);
//             frm.set_value("custom_job_card_id", "");
//             frm.set_value("customer", "");
//             frm.set_df_property("customer", "read_only", 0);
//             frm.clear_table("items");
//             frm.refresh_field("items");
//             frm.refresh_field("custom_job_card_id");
//             frm.refresh_field("customer");
//         }
//     },

//     custom_job_card_id: function(frm) {
//         if (frm.doc.custom_sale_type === "Service" && frm.doc.custom_job_card_id) {
//             frm.set_value("update_stock", 0);
//             frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
//             frm.refresh_field("update_stock");
//             frm.refresh_field("debit_to");

//             frappe.call({
//                 method: "frappe.client.get",
//                 args: {
//                     doctype: "AW Job Card",
//                     name: frm.doc.custom_job_card_id
//                 },
//                 callback: function(response) {
//                     if (response.message) {
//                         const job_card = response.message;

//                         // Set customer from AW Job Card
//                         frm.set_value("customer", job_card.customer || "");
//                         frm.set_df_property("customer", "read_only", job_card.customer ? 1 : 0);
//                         frm.refresh_field("customer");

//                         // Clear existing items
//                         frm.clear_table("items");

//                         // Fetch company abbr
//                         frappe.call({
//                             method: "frappe.client.get_value",
//                             args: {
//                                 doctype: "Company",
//                                 filters: { name: frm.doc.company },
//                                 fieldname: "abbr"
//                             },
//                             callback: function(company_response) {
//                                 let company_abbr = company_response.message.abbr || "A";

//                                 // Track added items to avoid duplicates
//                                 let added_items = new Set();

//                                 // Fetch all Delivery Notes
//                                 if (job_card.items && job_card.items.length > 0) {
//                                     const delivery_note_ids = [...new Set(job_card.items
//                                         .filter(item => item.delivery_note_id)
//                                         .map(item => item.delivery_note_id))];

//                                     if (delivery_note_ids.length > 0) {
//                                         let dn_count = delivery_note_ids.length;
//                                         delivery_note_ids.forEach(dn_id => {
//                                             frappe.call({
//                                                 method: "frappe.client.get",
//                                                 args: {
//                                                     doctype: "Delivery Note",
//                                                     name: dn_id
//                                                 },
//                                                 callback: function(dn_response) {
//                                                     if (dn_response.message && dn_response.message.items) {
//                                                         dn_response.message.items.forEach(dn_item => {
//                                                             let item_key = `${dn_item.item_code}_${dn_response.message.name}`;
//                                                             if (!added_items.has(item_key)) {
//                                                                 let item_row = frm.add_child("items");
//                                                                 item_row.item_code = dn_item.item_code;
//                                                                 item_row.item_name = dn_item.item_name;
//                                                                 item_row.description = dn_item.description;
//                                                                 item_row.qty = dn_item.qty;
//                                                                 item_row.uom = dn_item.uom;
//                                                                 item_row.stock_uom = dn_item.stock_uom;
//                                                                 item_row.conversion_factor = dn_item.conversion_factor;
//                                                                 item_row.rate = dn_item.rate;
//                                                                 item_row.amount = dn_item.amount;
//                                                                 item_row.warehouse = dn_item.warehouse || `Stores - ${company_abbr}`;
//                                                                 item_row.income_account = `Sales - ${company_abbr}`;
//                                                                 item_row.cost_center = `Main - ${company_abbr}`;
//                                                                 item_row.delivery_note = dn_response.message.name;
//                                                                 item_row.dn_detail = dn_item.name;
//                                                                 added_items.add(item_key);
//                                                             }
//                                                         });
//                                                     }
//                                                     dn_count--;
//                                                     if (dn_count === 0) {
//                                                         // Add labour charges after all Delivery Notes
//                                                         add_labour_charges(frm, job_card, company_abbr, added_items);
//                                                     }
//                                                 }
//                                             });
//                                         });
//                                     } else {
//                                         // Add labour charges if no Delivery Notes
//                                         add_labour_charges(frm, job_card, company_abbr, added_items);
//                                     }
//                                 } else {
//                                     // Add labour charges if no items
//                                     add_labour_charges(frm, job_card, company_abbr, added_items);
//                                 }
//                             }
//                         });
//                     } else {
//                         frappe.msgprint({
//                             title: __("Error"),
//                             indicator: "red",
//                             message: __("Job Card {0} not found.", [frm.doc.custom_job_card_id])
//                         });
//                         frm.set_value("customer", "");
//                         frm.set_df_property("customer", "read_only", 0);
//                         frm.clear_table("items");
//                         frm.refresh_field("items");
//                         frm.refresh_field("customer");
//                     }
//                 }
//             });
//         } else if (frm.doc.custom_sale_type === "Service" && !frm.doc.custom_job_card_id) {
//             frm.set_value("customer", "");
//             frm.set_df_property("customer", "read_only", 0);
//             frm.clear_table("items");
//             frm.refresh_field("customer");
//             frm.refresh_field("items");
//             frm.set_value("update_stock", 0);
//             frm.refresh_field("update_stock");
//         }
//     },

//     before_submit: function(frm) {
//         if (frm.doc.custom_sale_type === "Service") {
//             if (!frm.doc.custom_job_card_id) {
//                 frappe.msgprint({
//                     title: __("Error"),
//                     indicator: "red",
//                     message: __("Job Card ID is mandatory for Service Sales Invoice.")
//                 });
//                 frappe.validated = false;
//                 return;
//             }

//             frm.set_value("update_stock", 0);
//             frm.set_value("debit_to", `Debtors - ${frm.doc.company_abbr || "A"}`);
//             frm.refresh_field("update_stock");
//             frm.refresh_field("debit_to");

//             // Update AW Job Card
//             frappe.call({
//                 method: "frappe.client.set_value",
//                 args: {
//                     doctype: "AW Job Card",
//                     name: frm.doc.custom_job_card_id,
//                     fieldname: {
//                         status: "Close",
//                         sales_invoice: frm.doc.name
//                     }
//                 },
//                 callback: function() {
//                     frappe.msgprint({
//                         title: __("Success"),
//                         indicator: "green",
//                         message: __("Job Card {0} updated to Close.", [frm.doc.custom_job_card_id])
//                     });
//                 },
//                 error: function(err) {
//                     frappe.msgprint({
//                         title: __("Error"),
//                         indicator: "red",
//                         message: __("Failed to update Job Card {0}: {1}", [frm.doc.custom_job_card_id, err.message])
//                     });
//                     frappe.validated = false;
//                 }
//             });
//         }
//     }
// });

// // Helper function to add labour charges
// function add_labour_charges(frm, job_card, company_abbr, added_items) {
//     if (job_card.labour_charges && job_card.labour_charges.length > 0) {
//         job_card.labour_charges.forEach(labour => {
//             let item_key = `${labour.items}_labour`;
//             if (!added_items.has(item_key)) {
//                 let item_row = frm.add_child("items");
//                 item_row.item_code = labour.items;
//                 item_row.item_name = labour.items;
//                 item_row.description = labour.items;
//                 item_row.qty = 1;
//                 item_row.uom = "Nos";
//                 item_row.stock_uom = "Nos";
//                 item_row.conversion_factor = 1;
//                 item_row.rate = labour.rate_included_tax;
//                 item_row.amount = labour.rate_included_tax;
//                 item_row.warehouse = `Stores - ${company_abbr}`;
//                 item_row.income_account = `Sales - ${company_abbr}`;
//                 item_row.cost_center = `Main - ${company_abbr}`;
//                 added_items.add(item_key);
//             }
//         });
//         frm.refresh_field("items");
//     }
// }







// company-wise naming series: a new invoice switched to another company takes that company's series
frappe.ui.form.on("Sales Invoice", {
    company: function(frm) {
        if (!frm.is_new() || !frm.doc.custom_sale_type || !frm.doc.company) return;
        frappe.call({
            method: "autowings_app.api.get_sub_sales_types",
            args: { sales_type: frm.doc.custom_sale_type, company: frm.doc.company },
            callback: function(r) {
                const match = (r.message || []).find((d) => d.sub_sales_type === frm.doc.custom_sub_sales_type);
                if (match) {
                    frm.set_value("naming_series", match.sales_naming_series);
                } else {
                    frm.set_df_property("custom_sale_type", "read_only", 0);
                    frm.set_value("custom_sub_sales_type", "");
                    frm.set_value("naming_series", "");
                    frm.set_value("custom_sale_type", "");
                    handle_modal_logic(frm);
                }
            }
        });
    }
});
