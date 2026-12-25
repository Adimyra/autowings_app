frappe.pages['sub-status-dashboard'].on_page_load = function (wrapper) {
    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __('Sub Status Dashboard'),
        single_column: true
    });
    wrapper.sub_status_dashboard = new SubStatusDashboard(page);
};

frappe.pages['sub-status-dashboard'].on_page_show = function (wrapper) {
    const dashboard = wrapper.sub_status_dashboard;
    if (!dashboard) return;
    // /app/sub-status-dashboard/<Document Type> opens straight on that document type
    const wanted = frappe.get_route()[1];
    if (wanted) dashboard.doctype = wanted;
    dashboard.load();
};

const SSD_NONE = '__none__';
const SSD_ANY = '__any__';

// Frappe palette names; each has --<name>-500, --bg-<name> and --text-on-<name> (dark mode safe).
// Statuses differ per document type, so colours are given out in the order of the Statuses.
const SSD_PALETTE = ['blue', 'orange', 'purple', 'cyan', 'yellow', 'pink', 'red'];

const SSD_STYLE = `
.ssd { display: flex; flex-direction: column; gap: var(--margin-md); padding-bottom: var(--margin-xl); }
.ssd-panel, .ssd-kpi, .ssd-stage { background: var(--card-bg); border: 1px solid var(--border-color); border-radius: var(--border-radius-lg); }
.ssd-title { font-weight: 600; font-size: var(--text-md); }
.ssd-muted { color: var(--text-muted); font-size: var(--text-sm); }

.ssd-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: var(--margin-md); }
.ssd-kpi { padding: 14px 16px; cursor: pointer; transition: box-shadow .15s, transform .15s; border-left-width: 4px; }
.ssd-kpi:hover { box-shadow: var(--shadow-base); transform: translateY(-1px); }
.ssd-kpi-label { color: var(--text-muted); font-size: var(--text-sm); }
.ssd-kpi-value { font-size: 26px; font-weight: 700; line-height: 1.25; }
.ssd-kpi-sub { color: var(--text-muted); font-size: var(--text-xs); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ssd-stages { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--margin-md); }
.ssd-stage { padding: 12px 14px; cursor: pointer; border-top-width: 3px; transition: box-shadow .15s; }
.ssd-stage:hover { box-shadow: var(--shadow-base); }
.ssd-stage.active { box-shadow: 0 0 0 2px var(--primary); }
.ssd-stage-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.ssd-stage-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ssd-stage-count { font-size: 22px; font-weight: 700; }
.ssd-meter { height: 6px; border-radius: 3px; background: var(--control-bg); overflow: hidden; margin: 8px 0 6px; }
.ssd-meter > div { height: 100%; border-radius: 3px; }

.ssd-cols { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--margin-md); }
@media (max-width: 992px) { .ssd-cols { grid-template-columns: 1fr; } }
.ssd-panel-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px 16px; border-bottom: 1px solid var(--border-color); }
.ssd-panel-body { padding: 6px 0; max-height: 380px; overflow-y: auto; }
.ssd-empty { padding: 24px 16px; text-align: center; color: var(--text-muted); }

.ssd-bar-row { display: grid; grid-template-columns: minmax(0, 220px) minmax(60px, 1fr) 34px 52px; align-items: center; gap: 10px; padding: 7px 16px; cursor: pointer; }
.ssd-bar-row:hover, .ssd-bar-row.active { background: var(--fg-hover-color); }
.ssd-bar-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.ssd-bar-name small { display: block; font-weight: 400; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; }
.ssd-bar-track { height: 10px; border-radius: 5px; background: var(--control-bg); overflow: hidden; }
.ssd-bar-fill { height: 100%; border-radius: 5px; min-width: 4px; }
.ssd-bar-count { font-weight: 700; text-align: right; }
.ssd-bar-row.untagged .ssd-bar-name { font-weight: 400; font-style: italic; color: var(--text-muted); }

.ssd-wait { display: inline-block; min-width: 40px; text-align: center; padding: 1px 8px; border-radius: 10px; font-size: var(--text-xs); font-weight: 600; white-space: nowrap; }

.ssd-feed-item { padding: 9px 16px; border-bottom: 1px solid var(--border-color); }
.ssd-feed-item:last-child { border-bottom: none; }
.ssd-feed-reason { color: var(--text-muted); font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.ssd-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.ssd-chip { padding: 2px 10px; border-radius: 12px; border: 1px solid var(--border-color); cursor: pointer; font-size: var(--text-sm); background: var(--card-bg); user-select: none; }
.ssd-chip.active { background: var(--primary); border-color: var(--primary); color: #fff; }
.ssd-table { margin: 0; }
.ssd-table th { font-weight: 500; color: var(--text-muted); font-size: var(--text-sm); border-top: none !important; white-space: nowrap; cursor: pointer; user-select: none; }
.ssd-table th:hover { color: var(--text-color); }
.ssd-table th.sorted { color: var(--text-color); font-weight: 600; }
.ssd-table tr.ssd-filter-row th { padding-top: 0; cursor: default; border-bottom: 1px solid var(--border-color); }
.ssd-filter-row .form-control { height: 24px; padding: 2px 6px; font-size: var(--text-sm); width: 100%; min-width: 0; }
.ssd-filter-row select.form-control { padding-right: 18px; }
.ssd-columns-menu { padding: 6px 0; min-width: 190px; max-height: 320px; overflow-y: auto; }
.ssd-columns-menu label { display: flex; align-items: center; gap: 8px; padding: 5px 14px; margin: 0; cursor: pointer; font-weight: 400; }
.ssd-columns-menu label:hover { background: var(--fg-hover-color); }
.ssd-columns-menu input { margin: 0; }
.ssd-scope { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; color: var(--text-muted); font-size: var(--text-sm); }
.ssd-scope b { color: var(--text-color); font-weight: 600; }
.ssd-table td { vertical-align: middle !important; white-space: nowrap; }
.ssd-table th, .ssd-table td { padding-left: 8px !important; padding-right: 8px !important; }
.ssd-clip { max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ssd-table tbody tr { cursor: pointer; }
.ssd-table tbody tr:hover { background: var(--fg-hover-color); }
.ssd-reason { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;

class SubStatusDashboard {
    constructor(page) {
        this.page = page;
        this.data = null;
        this.doctype = null;
        this.status_colors = {};
        this.orders = [];
        this.search = '';
        this.include_closed = false;
        this.dates = { from: null, to: null };
        this.sort = { key: 'waiting_days', dir: -1 };
        this.col_filters = {};  // per-column filters typed in the table header
        // What the order table shows. Default: every order that has a Sub Status, longest waiting first.
        this.sel = { status: null, sub: SSD_ANY, min_days: 0 };
        this.setup_columns();

        page.set_primary_action(__('Refresh'), () => this.load(), 'refresh');
        this.setup_menu();
        this.setup_filters();

        this.$body = $(`
            <div class="ssd">
                <style>${SSD_STYLE}</style>
                <div class="ssd-scope"></div>
                <div class="ssd-kpis"></div>
                <div class="ssd-stages"></div>
                <div class="ssd-cols">
                    <div class="ssd-panel">
                        <div class="ssd-panel-head">
                            <span class="ssd-title ssd-stuck-title"></span>
                            <span class="ssd-muted">${__('Click a row to see its documents')}</span>
                        </div>
                        <div class="ssd-panel-body ssd-stuck"></div>
                    </div>
                    <div class="ssd-panel">
                        <div class="ssd-panel-head"><span class="ssd-title">${__('Recent changes')}</span></div>
                        <div class="ssd-panel-body ssd-activity"></div>
                    </div>
                </div>
                <div class="ssd-panel">
                    <div class="ssd-panel-head">
                        <span class="ssd-title ssd-orders-title"></span>
                        <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                            <div class="ssd-chips"></div>
                            <div class="dropdown">
                                <button class="btn btn-default btn-xs" data-toggle="dropdown">${__('Columns')}</button>
                                <div class="dropdown-menu dropdown-menu-right ssd-columns-menu"></div>
                            </div>
                            <button class="btn btn-default btn-xs ssd-reset">${__('Reset')}</button>
                            <button class="btn btn-default btn-xs ssd-open-list">${__('Open in list')}</button>
                        </div>
                    </div>
                    <div class="ssd-orders"></div>
                </div>
            </div>`).appendTo(page.main);

        this.bind();
    }

    // ------------------------------------------------------------------ setup

    // The "..." menu: things used rarely stay out of the way
    setup_menu() {
        const page = this.page;
        page.clear_menu();
        page.add_menu_item(
            this.include_closed ? __('Hide finished documents') : __('Show finished documents'),
            () => {
                this.include_closed = !this.include_closed;
                this.setup_menu();
                this.load();
            }
        );
        page.add_menu_item(__('Sub Status Settings'), () => frappe.set_route('Form', 'Sub Status Settings'));
        page.add_menu_item(__('Open document list'), () => { if (this.doctype) frappe.set_route('List', this.doctype); });
        page.add_menu_item(__('Sub Status History'), () => frappe.set_route('List', 'Sub Status Log', this.doctype ? { reference_doctype: this.doctype } : {}));
    }

    // One filter bar on top: document type, search and date
    setup_filters() {
        const page = this.page;

        this.doctype_field = page.add_field({
            fieldname: 'document_type', label: __('Document'), fieldtype: 'Select', options: [],
            change: () => {
                const value = this.doctype_field.get_value();
                if (!value || value === this.doctype) return;
                this.doctype = value;
                this.reset_view();
                this.load();
            }
        });

        this.search_field = page.add_field({
            fieldname: 'search', label: __('Search'), fieldtype: 'Data'
        });
        this.search_field.$input.on('input', frappe.utils.debounce(() => {
            this.search = (this.search_field.$input.val() || '').trim();
            this.load_orders();
        }, 350));

        this.date_field = page.add_field({
            fieldname: 'order_date', label: __('Date'), fieldtype: 'Select',
            options: [
                { value: 'all', label: __('All dates') },
                { value: 'today', label: __('Today') },
                { value: '7', label: __('Last 7 days') },
                { value: '30', label: __('Last 30 days') },
                { value: 'month', label: __('This month') },
                { value: 'last_month', label: __('Last month') },
                { value: 'custom', label: __('Custom range') }
            ],
            default: 'all',
            change: () => this.on_date_change()
        });

        this.range_field = page.add_field({
            fieldname: 'date_range', label: __('From - To'), fieldtype: 'DateRange',
            change: () => this.on_date_change()
        });
        this.range_field.$wrapper.hide();
    }

    on_date_change() {
        const dt = frappe.datetime;
        const today = dt.get_today();
        const preset = this.date_field.get_value() || 'all';
        this.range_field.$wrapper.toggle(preset === 'custom');

        let from = null, to = null;
        if (preset === 'today') { from = today; to = today; }
        else if (preset === '7') { from = dt.add_days(today, -6); to = today; }
        else if (preset === '30') { from = dt.add_days(today, -29); to = today; }
        else if (preset === 'month') { from = dt.month_start(); to = dt.month_end(); }
        else if (preset === 'last_month') { to = dt.add_days(dt.month_start(), -1); from = dt.add_months(dt.month_start(), -1); }
        else if (preset === 'custom') {
            const range = this.range_field.get_value() || [];
            if (range.length !== 2 || !range[0] || !range[1]) return;  // wait until both dates are picked
            from = range[0]; to = range[1];
        }

        if (from === this.dates.from && to === this.dates.to) return;
        this.dates = { from: from, to: to };
        this.load();
    }

    // Table columns. "on" is the default; the user's choice is remembered in this browser.
    setup_columns() {
        const text = (key) => (o) => this.esc(o[key]);
        // Long names are cut with "..." (full text on hover) so every row stays one line
        const clip = (key) => (o) => `<div class="ssd-clip" title="${this.esc(o[key])}">${this.esc(o[key])}</div>`;
        const date = (key) => (o) => (o[key] ? frappe.datetime.str_to_user(o[key]) : '');
        this.columns = [
            { key: 'name', label: __('Document'), on: true, locked: true, nowrap: true, filter: 'text',
                html: (o) => `<a href="${this.doc_url(o.name)}">${this.esc(o.name)}</a>` },
            { key: 'party', label: __('Name'), on: true, filter: 'text', html: clip('party') },
            { key: 'doc_date', label: __('Date'), on: true, nowrap: true, filter: 'date', html: date('doc_date') },
            { key: 'amount', label: __('Amount'), on: true, right: true, nowrap: true, number: true, filter: 'min', html: (o) => this.money(o.amount) },
            { key: 'status', label: __('Status'), on: true, filter: 'select', html: (o) => this.pill(__(o.status), this.color(o.status)) },
            { key: 'sub_status', label: __('Sub Status'), on: true, filter: 'select',
                html: (o) => (o.sub_status ? clip('sub_status')(o) : `<span class="text-muted">-</span>`) },
            { key: 'reason', label: __('Reason'), on: true, filter: 'text',
                html: (o) => `<div class="ssd-reason" title="${this.esc(o.reason)}">${this.esc(o.reason)}</div>` },
            { key: 'updated_by_name', label: __('Updated by'), on: true, nowrap: true, filter: 'select', html: text('updated_by_name') },
            { key: 'updated_on', label: __('Updated on'), on: false, nowrap: true, filter: 'date', html: date('updated_on') },
            { key: 'last_action', label: __('Update type'), on: false, nowrap: true, filter: 'select', html: (o) => this.esc(__(o.last_action || '')) },
            { key: 'waiting_days', label: __('Waiting'), on: true, right: true, number: true,
                html: (o) => `<span title="${o.sub_status ? __('Since the Sub Status was last updated') : __('Since the document date')}">
                    ${this.wait_badge(o.waiting_days, !o.sub_status)}</span>` }
        ];
    }

    // Column names and availability follow the document type; the user's choice is per document type
    apply_doctype_columns() {
        const d = this.data;
        const set = (key, label, available) => {
            const column = this.columns.find((c) => c.key === key);
            if (label) column.label = __(label);
            column.unavailable = !available;
        };
        set('name', this.doctype, true);
        set('party', d.party_label, d.has_party);
        set('doc_date', d.date_label, true);
        set('amount', d.amount_label, d.has_amount);
        set('status', d.status_label, true);
        this.columns.forEach((c) => { c.on = c.default_on === undefined ? (c.default_on = c.on) : c.default_on; });
        try {
            const saved = JSON.parse(localStorage.getItem('ssd_columns:' + this.doctype) || 'null');
            if (Array.isArray(saved)) this.columns.forEach((c) => { if (!c.locked) c.on = saved.includes(c.key); });
        } catch (e) { /* storage not available: keep the defaults */ }
    }

    shown_columns() { return this.columns.filter((c) => c.on && !c.unavailable); }

    doc_url(name) { return `/app/${frappe.router.slug(this.doctype)}/${encodeURIComponent(name)}`; }

    reset_view() {
        this.sort = { key: 'waiting_days', dir: -1 };
        this.col_filters = {};
        this.sel = { status: null, sub: SSD_ANY, min_days: 0 };
    }

    save_columns() {
        try {
            localStorage.setItem('ssd_columns:' + this.doctype, JSON.stringify(this.columns.filter((c) => c.on).map((c) => c.key)));
        } catch (e) { /* storage not available */ }
    }

    // ------------------------------------------------------------------ helpers

    esc(text) { return frappe.utils.escape_html(text == null ? '' : String(text)); }

    money(value) { return this.data && this.data.has_amount ? format_currency(value || 0, this.currency, 0) : ''; }

    color(status) { return this.status_colors[status] || 'gray'; }

    pill(text, color) {
        return `<span class="indicator-pill ${color} no-indicator-dot ellipsis" style="max-width: 100%;" title="${this.esc(text)}">${this.esc(text)}</span>`;
    }

    wait_label(days) {
        if (days < 1) {
            const hours = Math.round(days * 24);
            return hours < 1 ? __('now') : __('{0} h', [hours]);
        }
        return __('{0} d', [Math.floor(days)]);
    }

    // Green: under a day. Orange: getting old. Red: stuck.
    wait_badge(days, muted) {
        const color = muted ? 'gray' : (days >= this.stuck_days ? 'red' : (days >= 1 ? 'orange' : 'green'));
        return `<span class="ssd-wait" style="background: var(--bg-${color}); color: var(--text-on-${color});">${this.wait_label(days)}</span>`;
    }

    select(sel) {
        this.sel = Object.assign({ status: null, sub: null, min_days: 0 }, sel);
        this.render();
        this.load_orders();
        const top = this.$body.find('.ssd-orders-title').closest('.ssd-panel');
        if (top.length) frappe.utils.scroll_to(top, true, 80);
    }

    // ------------------------------------------------------------------ events

    bind() {
        const $b = this.$body;
        $b.on('click', '.ssd-kpi', (e) => {
            const kind = $(e.currentTarget).attr('data-kpi');
            if (kind === 'all') this.select({});
            if (kind === 'tagged') this.select({ sub: SSD_ANY });
            if (kind === 'untagged') this.select({ sub: SSD_NONE });
            if (kind === 'stuck') this.select({ sub: SSD_ANY, min_days: this.stuck_days });
            if (kind === 'longest' && this.data.kpis.longest_doc) {
                frappe.set_route('Form', this.doctype, this.data.kpis.longest_doc);
            }
        });
        $b.on('click', '.ssd-stage', (e) => {
            const status = $(e.currentTarget).attr('data-status');
            this.select(this.sel.status === status && !this.sel.sub ? { sub: SSD_ANY } : { status: status });
        });
        $b.on('click', '.ssd-bar-row', (e) => {
            const $row = $(e.currentTarget);
            this.select({ status: $row.attr('data-status'), sub: $row.attr('data-sub') });
        });
        $b.on('click', '.ssd-chip', (e) => {
            this.sel.min_days = parseFloat($(e.currentTarget).attr('data-days')) || 0;
            this.render_orders_head();
            this.load_orders();
        });
        $b.on('click', '.ssd-columns-menu', (e) => e.stopPropagation());
        $b.on('change', '.ssd-columns-menu input', (e) => {
            const column = this.columns.find((c) => c.key === $(e.currentTarget).attr('data-key'));
            column.on = e.currentTarget.checked;
            this.save_columns();
            this.render_orders();
        });
        $b.on('input change', '.ssd-filter-row .form-control', (e) => {
            const $input = $(e.currentTarget);
            this.col_filters[$input.attr('data-key')] = $input.val() || '';
            this.render_rows();  // only the rows: the box being typed in keeps its focus
        });
        $b.on('click', '.ssd-table tr.ssd-head-row th', (e) => {
            const key = $(e.currentTarget).attr('data-key');
            const column = this.columns.find((c) => c.key === key);
            if (this.sort.key === key) this.sort.dir = -this.sort.dir;
            else this.sort = { key: key, dir: column.number ? -1 : 1 };  // numbers: biggest first
            this.render_orders();
        });
        $b.on('click', '.ssd-reset', () => {
            this.sort = { key: 'waiting_days', dir: -1 };
            this.col_filters = {};
            this.search = '';
            this.search_field.$input.val('');
            this.select({ sub: SSD_ANY });
        });
        $b.on('click', '.ssd-orders tbody tr', (e) => {
            const name = $(e.currentTarget).attr('data-name');
            if (!name || $(e.target).closest('a').length) return;
            frappe.set_route('Form', this.doctype, name);
        });
        $b.on('click', '.ssd-feed-item a', (e) => {
            e.preventDefault();
            frappe.set_route('Form', this.doctype, $(e.currentTarget).attr('data-name'));
        });
        $b.on('click', '.ssd-open-list', () => {
            const filters = {};
            if (this.sel.status) filters[this.data.status_field || 'status'] = this.sel.status;
            if (this.sel.sub === SSD_NONE) filters.custom_sub_status = ['is', 'not set'];
            else if (this.sel.sub === SSD_ANY) filters.custom_sub_status = ['is', 'set'];
            else if (this.sel.sub) filters.custom_sub_status = this.sel.sub;
            frappe.set_route('List', this.doctype, filters);
        });
    }

    // ------------------------------------------------------------------ data

    closed() { return this.include_closed ? 1 : 0; }

    date_args() { return { from_date: this.dates.from, to_date: this.dates.to }; }

    load() {
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_dashboard',
            args: Object.assign({ doctype: this.doctype, include_closed: this.closed() }, this.date_args()),
            callback: (r) => {
                if (!r.message) return;
                if (!r.message.doctype) { this.render_not_set_up(); return; }
                const changed = this.loaded_doctype !== r.message.doctype;
                this.loaded_doctype = r.message.doctype;
                this.data = r.message;
                this.doctype = r.message.doctype;
                this.currency = r.message.currency;
                this.stuck_days = r.message.stuck_days;
                // One colour per Status, in Status order; finished ones are green
                this.status_colors = {};
                let used = 0;
                (r.message.all_statuses || []).forEach((s) => {
                    this.status_colors[s] = (r.message.closed_statuses || []).includes(s)
                        ? 'green' : SSD_PALETTE[used++ % SSD_PALETTE.length];
                });
                this.doctype_field.df.options = r.message.doctypes.map((d) => ({ value: d, label: __(d) }));
                this.doctype_field.refresh();
                this.doctype_field.$input.val(this.doctype);
                this.page.set_title(__('Sub Status: {0}', [__(this.doctype)]));
                if (changed) this.apply_doctype_columns();
                this.render();
                this.load_orders();
            }
        });
    }

    load_orders() {
        const sel = this.sel;
        const search = this.search;
        frappe.call({
            method: 'autowings_app.sub_status.engine.get_dashboard_docs',
            args: Object.assign({
                doctype: this.doctype, status: sel.status, sub_status: sel.sub, min_days: sel.min_days,
                include_closed: this.closed(), search: this.search, limit: 2000
            }, this.date_args()),
            callback: (r) => {
                // Ignore an answer for a selection the user has already left
                if (sel !== this.sel || search !== this.search) return;
                this.orders = (r.message || {}).docs || [];
                this.orders_total = (r.message || {}).total || 0;
                this.render_orders();
            }
        });
    }

    // ------------------------------------------------------------------ render

    render_not_set_up() {
        this.$body.find('.ssd-kpis, .ssd-stages, .ssd-stuck, .ssd-activity, .ssd-orders').empty();
        this.$body.find('.ssd-scope').html(`<div class="ssd-empty">
            ${__('No document type is set up for Sub Status yet.')}
            <a href="/app/sub-status-settings">${__('Open Sub Status Settings')}</a></div>`);
    }

    render() {
        if (!this.data) return;
        this.render_scope();
        this.render_kpis();
        this.render_stages();
        this.render_stuck();
        this.render_activity();
        this.render_orders_head();
    }

    // One line that says what the numbers below cover
    render_scope() {
        const d = this.dates;
        const user_date = frappe.datetime.str_to_user;
        const closed = (this.data.closed_statuses || []).join(', ');
        const what = this.include_closed || !closed ? __('All documents') : __('Open documents only (without {0})', [closed]);
        const when = d.from ? __('dated {0} to {1}', [user_date(d.from), user_date(d.to)]) : __('all dates');
        this.$body.find('.ssd-scope').html(`<span><b>${what}</b> · ${when}</span>`);
    }

    render_kpis() {
        const k = this.data.kpis;
        const pct = k.docs ? Math.round((k.tagged / k.docs) * 100) : 0;
        const tile = (kind, color, label, value, sub) => `
            <div class="ssd-kpi" data-kpi="${kind}" style="border-left-color: var(--${color}-500);">
                <div class="ssd-kpi-label">${label}</div>
                <div class="ssd-kpi-value">${value}</div>
                <div class="ssd-kpi-sub">${sub}</div>
            </div>`;
        this.$body.find('.ssd-kpis').html([
            tile('all', 'blue', this.include_closed ? __('All documents') : __('Open documents'), k.docs, this.money(k.amount) || __(this.doctype)),
            tile('tagged', 'green', __('With a Sub Status'), k.tagged, __('{0}% of these documents', [pct])),
            tile('untagged', 'gray', __('No Sub Status yet'), k.untagged, __('Not marked by anyone')),
            tile('stuck', 'red', __('Stuck {0}+ days', [this.stuck_days]), k.stuck, __('Same Sub Status, no update')),
            tile('longest', 'orange', __('Longest wait'), k.longest_doc ? this.wait_label(k.longest_days) : '-',
                k.longest_doc ? this.esc(k.longest_doc) : __('Nothing waiting'))
        ].join(''));
    }

    render_stages() {
        const html = this.data.statuses.map((s) => {
            const color = this.color(s.status);
            const pct = s.docs ? Math.round((s.tagged / s.docs) * 100) : 0;
            const active = this.sel.status === s.status ? 'active' : '';
            return `
                <div class="ssd-stage ${active}" data-status="${this.esc(s.status)}" style="border-top-color: var(--${color}-500);">
                    <div class="ssd-stage-head">
                        <span class="ssd-stage-name">${this.esc(__(s.status) || __('No Status'))}</span>
                        ${s.stuck ? `<span class="ssd-wait" style="background: var(--bg-red); color: var(--text-on-red);">${__('{0} stuck', [s.stuck])}</span>` : ''}
                    </div>
                    <div class="ssd-stage-count">${s.docs}</div>
                    <div class="ssd-muted">${this.money(s.amount)}</div>
                    <div class="ssd-meter"><div style="width: ${pct}%; background: var(--${color}-500);"></div></div>
                    <div class="ssd-muted">${__('{0} with Sub Status · {1} without', [s.tagged, s.docs - s.tagged])}</div>
                </div>`;
        }).join('');
        this.$body.find('.ssd-stages').html(html || `<div class="ssd-empty">${__('No open documents.')}</div>`);
    }

    render_stuck() {
        const sel = this.sel;
        const statuses = this.data.statuses.filter((s) => !sel.status || s.status === sel.status);
        this.$body.find('.ssd-stuck-title').text(
            sel.status ? __('Where {0} documents are waiting', [__(sel.status)]) : __('Where documents are waiting')
        );

        let rows = [];
        statuses.forEach((s) => {
            s.subs.forEach((sub) => { if (sub.docs) rows.push(Object.assign({ status: s.status }, sub)); });
        });
        rows.sort((a, b) => b.docs - a.docs || b.oldest_days - a.oldest_days);
        // Finished orders without a Sub Status are not waiting on anybody: leave them out
        const untagged = statuses
            .filter((s) => s.untagged.docs && !(this.data.closed_statuses || []).includes(s.status))
            .map((s) => Object.assign({ status: s.status }, s.untagged));

        if (!rows.length && !untagged.length) {
            this.$body.find('.ssd-stuck').html(`<div class="ssd-empty">${__('Nothing here.')}</div>`);
            return;
        }

        // Bars compare the Sub Statuses with each other; the big "no Sub Status" groups get their own scale
        const max = Math.max(1, ...rows.map((r) => r.docs));
        const max_untagged = Math.max(1, ...untagged.map((r) => r.docs));
        const line = (r, is_untagged) => {
            const color = this.color(r.status);
            const key = is_untagged ? SSD_NONE : r.sub_status;
            const active = sel.status === r.status && sel.sub === key ? 'active' : '';
            const width = Math.round((r.docs / (is_untagged ? max_untagged : max)) * 100);
            return `
                <div class="ssd-bar-row ${is_untagged ? 'untagged' : ''} ${active}" data-status="${this.esc(r.status)}" data-sub="${this.esc(key)}">
                    <div class="ssd-bar-name" title="${this.esc(r.sub_status || '')}">
                        ${is_untagged ? __('No Sub Status') : this.esc(r.sub_status)}
                        <small>${[this.esc(__(r.status)), this.money(r.amount)].filter(Boolean).join(' · ')}</small>
                    </div>
                    <div class="ssd-bar-track"><div class="ssd-bar-fill" style="width: ${width}%; background: var(--${is_untagged ? 'gray-400' : color + '-500'});"></div></div>
                    <div class="ssd-bar-count">${r.docs}</div>
                    <div class="text-right">${this.wait_badge(r.oldest_days, is_untagged)}</div>
                </div>`;
        };
        this.$body.find('.ssd-stuck').html(
            rows.map((r) => line(r, false)).join('') + untagged.map((r) => line(r, true)).join('')
        );
    }

    render_activity() {
        const items = (this.data.activity || []).map((a) => {
            const who = `<b>${this.esc(a.changed_by_name || a.changed_by || '')}</b>`;
            const to = this.pill(a.to_sub_status || '', this.color(a.doc_status));
            const from = `<span class="text-muted">${this.esc(a.from_sub_status || '')}</span>`;
            let text;
            if (a.action === 'Set') text = __('{0} set {1}', [who, to]);
            else if (a.action === 'Changed') text = __('{0} moved {1} to {2}', [who, from, to]);
            else if (a.action === 'Reason Updated') text = __('{0} updated the reason on {1}', [who, to]);
            else if (a.action === 'Cleared') text = __('{0} cleared {1}', [who, from]);
            else text = __('{0} cleared: Status moved to {1}', [from, `<b>${this.esc(__(a.doc_status || ''))}</b>`]);

            return `
                <div class="ssd-feed-item">
                    <div style="display: flex; justify-content: space-between; gap: 8px;">
                        <a href="#" data-name="${this.esc(a.reference_name)}">${this.esc(a.reference_name)}</a>
                        <span class="ssd-muted" style="white-space: nowrap;">${frappe.datetime.comment_when(a.changed_on)}</span>
                    </div>
                    <div>${text}</div>
                    ${a.reason && a.action !== 'Cleared (Status Changed)' ? `<div class="ssd-feed-reason" title="${this.esc(a.reason)}">${this.esc(a.reason)}</div>` : ''}
                </div>`;
        }).join('');
        this.$body.find('.ssd-activity').html(items || `<div class="ssd-empty">${__('No Sub Status changes yet.')}</div>`);
    }

    orders_title() {
        const sel = this.sel;
        const parts = [];
        if (sel.status) parts.push(__(sel.status));
        if (sel.sub === SSD_NONE) parts.push(__('No Sub Status'));
        else if (sel.sub === SSD_ANY) parts.push(__('With a Sub Status'));
        else if (sel.sub) parts.push(sel.sub);
        if (!parts.length) parts.push(this.include_closed ? __('All documents') : __('All open documents'));
        return parts.join(' › ');
    }

    render_orders_head() {
        const chips = [[0, __('Any wait')], [1, __('1+ day')], [3, __('3+ days')], [7, __('7+ days')]];
        this.$body.find('.ssd-chips').html(chips.map(([days, label]) =>
            `<span class="ssd-chip ${this.sel.min_days === days ? 'active' : ''}" data-days="${days}">${label}</span>`
        ).join(''));
        this.$body.find('.ssd-orders-title').text(this.orders_title());
    }

    // Header + filter row. Rebuilt when the data, the columns or the sort change.
    render_orders() {
        const columns = this.shown_columns();
        this.$body.find('.ssd-columns-menu').html(this.columns.filter((c) => !c.locked && !c.unavailable).map((c) =>
            `<label><input type="checkbox" data-key="${c.key}" ${c.on ? 'checked' : ''}> ${c.label}</label>`
        ).join(''));

        if (!this.orders.length) {
            this.$body.find('.ssd-orders-title').text(`${this.orders_title()} (0)`);
            this.$body.find('.ssd-orders').html(`<div class="ssd-empty">${__('Nothing matches.')}</div>`);
            return;
        }

        const key = this.sort.key, dir = this.sort.dir;
        const cell_class = (c) => [c.right ? 'text-right' : '', c.nowrap ? 'text-nowrap' : ''].join(' ');
        const head = columns.map((c) => `
            <th data-key="${c.key}" class="${cell_class(c)} ${key === c.key ? 'sorted' : ''}">
                ${c.label}${key === c.key ? (dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('');

        const filters = columns.map((c) => {
            const current = this.col_filters[c.key] || '';
            let box = '';
            if (c.filter === 'select') {
                // Choices are the values present in the loaded orders
                const values = [...new Set(this.orders.map((o) => o[c.key]).filter(Boolean))].sort();
                if (current && current !== SSD_NONE && !values.includes(current)) values.push(current);
                box = `<select class="form-control" data-key="${c.key}">
                    <option value="">${__('All')}</option>
                    ${values.map((v) => `<option value="${this.esc(v)}" ${v === current ? 'selected' : ''}>${this.esc(__(v))}</option>`).join('')}
                    ${c.key === 'sub_status' ? `<option value="${SSD_NONE}" ${current === SSD_NONE ? 'selected' : ''}>${__('No Sub Status')}</option>` : ''}
                </select>`;
            } else if (c.filter) {
                const hint = c.filter === 'min' ? __('Min') : (c.filter === 'date' ? __('e.g. 16-11') : __('Search'));
                box = `<input type="text" class="form-control ${c.right ? 'text-right' : ''}" data-key="${c.key}"
                    placeholder="${hint}" value="${this.esc(current)}">`;
            }
            return `<th>${box}</th>`;
        }).join('');

        this.$body.find('.ssd-orders').html(`
            <div class="table-responsive">
                <table class="table ssd-table">
                    <thead>
                        <tr class="ssd-head-row">${head}</tr>
                        <tr class="ssd-filter-row">${filters}</tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>`);
        this.render_rows();
    }

    // Does one order pass every column filter?
    passes_filters(order) {
        return this.columns.every((c) => {
            const wanted = (this.col_filters[c.key] || '').trim();
            if (!c.on || c.unavailable || !c.filter || !wanted) return true;
            const value = order[c.key];
            if (c.filter === 'select') return wanted === SSD_NONE ? !value : value === wanted;
            if (c.filter === 'min') return (value || 0) >= (parseFloat(wanted.replace(/[^0-9.]/g, '')) || 0);
            if (c.filter === 'date') {
                // Match what the user sees (16-11-2026) as well as the stored form (2026-11-16)
                const shown = value ? frappe.datetime.str_to_user(value) : '';
                return shown.includes(wanted) || String(value || '').includes(wanted);
            }
            return String(value || '').toLowerCase().includes(wanted.toLowerCase());
        });
    }

    // Rows only: filtered, sorted, and capped so a long list stays fast
    render_rows() {
        const MAX_ROWS = 300;
        const columns = this.shown_columns();
        const key = this.sort.key, dir = this.sort.dir;
        const value = (o) => {
            const v = o[key];
            return typeof v === 'number' ? v : (v == null ? '' : String(v).toLowerCase());
        };
        const rows = this.orders.filter((o) => this.passes_filters(o)).sort((a, b) => {
            const x = value(a), y = value(b);
            return (x > y ? 1 : x < y ? -1 : 0) * dir;
        });

        const count = rows.length > MAX_ROWS ? __('showing {0} of {1}', [MAX_ROWS, rows.length]) : rows.length;
        this.$body.find('.ssd-orders-title').text(`${this.orders_title()} (${count})`);

        const cell_class = (c) => [c.right ? 'text-right' : '', c.nowrap ? 'text-nowrap' : ''].join(' ');
        const body = rows.slice(0, MAX_ROWS).map((o) => `
            <tr data-name="${this.esc(o.name)}">
                ${columns.map((c) => `<td class="${cell_class(c)}">${c.html(o)}</td>`).join('')}
            </tr>`).join('');
        this.$body.find('.ssd-orders tbody').html(
            body || `<tr><td colspan="${columns.length}" class="ssd-empty">${__('Nothing matches these filters.')}</td></tr>`
        );
    }
}
