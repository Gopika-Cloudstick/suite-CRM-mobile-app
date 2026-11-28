import { PAY_MODES } from "@/common/config/appConfig";
import { addDays, titleCase } from "@/common/utils/format";
import { round2 } from "@/common/utils/discount";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { balOf, effStatus, invTotal, paidOf } from "@/modules/bookings/utils/bookingMath";
import type { Branch } from "@/modules/branches/types/branch.types";
import type { Customer } from "@/modules/customers/types/customer.types";
import type { Expense } from "@/modules/expenses/types/expense.types";
import type { Garment } from "@/modules/inventory/types/inventory.types";
import type { DiscountRequest } from "@/modules/invoices/types/discount.types";
import type { Product, Sale } from "@/modules/sales/types/sale.types";
import type { AppSettings } from "@/modules/settings/types/settings.types";
import type { Staff } from "@/modules/staff/types/staff.types";
import type { Transfer } from "@/modules/transfers/types/transfer.types";
import type { Cell, Col, Option, ReportConfig, ReportData, ReportFilters, ReportType } from "../types/report.types";

// ---------------------------------------------------------------------------------------------------------------
// The reports of the website, worked out from the data in the app. Every report has the dates and the branch;
// what else it offers (search, grouping, usage, status ...) is in `reportConfig`, the same as on the website.
// ---------------------------------------------------------------------------------------------------------------

export const REPORT_TYPES: { type: ReportType; group: string; label: string }[] = [
	{ type: "billing", group: "Finance", label: "Billing report" },
	{ type: "payment", group: "Finance", label: "Payment report" },
	{ type: "expense", group: "Finance", label: "Expense report" },
	{ type: "sales", group: "Sales", label: "Sales report" },
	{ type: "booking", group: "Operations", label: "Booking report" },
	{ type: "transfer", group: "Inventory", label: "Transfer report" },
	{ type: "stock", group: "Inventory", label: "Stock report" },
	{ type: "product-usage", group: "Inventory", label: "Product usage report" },
	{ type: "staff-performance", group: "People", label: "Staff performance" },
	{ type: "discount-staff", group: "People", label: "Discount by staff" },
	{ type: "discount-date", group: "People", label: "Discount by date" },
	{ type: "customer", group: "People", label: "Customer report" },
	{ type: "customer-history", group: "People", label: "Customer history" }
];

const opts = (rows: [string, string][]): Option[] => rows.map(([value, label]) => ({ value, label }));

export const GROUP_PERIODS = opts([["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]]);
export const SALE_STATUS = opts([["completed", "Completed"], ["cancelled", "Cancelled"], ["all", "All"]]);
export const USAGE = opts([["high", "Most rented"], ["low", "Least rented"], ["all", "All"], ["removed", "Retired / removed"], ["damaged_retired", "Damaged / retired"]]);
export const TRANSFER_TYPES = opts([["temporary", "Temporary"], ["permanent", "Permanent"]]);

const SALES_GROUPS = opts([["period", "Period"], ["product", "Product"], ["staff", "Staff"], ["branch", "Branch"], ["category", "Category"], ["customer", "Customer"], ["branch_product", "Branch + Product"], ["branch_category", "Branch + Category"]]);
const EXPENSE_GROUPS = opts([["register", "Register"], ["day", "Day-wise summary"], ["month", "Monthly summary"], ["category", "Category"], ["branch", "Branch"]]);
const USAGE_GROUPS = opts([["garment", "Garment"], ["product", "Product (rental count)"], ["branch", "Branch"]]);
const STAFF_GROUPS = opts([["staff", "Staff"], ["branch", "Branch"]]);

const BASE: ReportConfig = { hasSearch: false, hasGroup: false, groupByOptions: null, hasUsage: false, statusLabel: null, statusOptions: null, hasTransferType: false, hasDates: true, hasSalesFilters: false, defaultDays: null };

const CONFIG: Partial<Record<ReportType, Partial<ReportConfig>>> = {
	sales: { hasSearch: true, hasGroup: true, groupByOptions: SALES_GROUPS, hasSalesFilters: true, defaultDays: 30 },
	billing: { hasSearch: true, statusLabel: "Invoice status", statusOptions: opts([["active", "Active"], ["cancelled", "Cancelled"], ["closed", "Closed"], ["changed", "Changed"]]) },
	payment: { hasSearch: true },
	expense: { hasSearch: true, groupByOptions: EXPENSE_GROUPS },
	booking: { hasSearch: true, statusLabel: "Booking status", statusOptions: opts([["booked", "Booked"], ["ready_to_deliver", "Ready to deliver"], ["delivered", "Delivered"], ["returned", "Returned"], ["cancelled", "Cancelled"], ["overdue", "Overdue"]]) },
	transfer: { hasSearch: true, statusLabel: "Transfer status", statusOptions: opts([["scheduled", "Scheduled"], ["active", "Active"], ["returned", "Returned"], ["completed", "Completed"], ["cancelled", "Cancelled"]]), hasTransferType: true },
	stock: { hasDates: false, hasSearch: true },
	"product-usage": { hasSearch: true, hasUsage: true, groupByOptions: USAGE_GROUPS },
	"staff-performance": { hasSearch: true, groupByOptions: STAFF_GROUPS },
	"discount-staff": { hasSearch: true },
	"discount-date": { hasSearch: true, hasGroup: true },
	customer: { hasSearch: true, statusLabel: "Customer details", statusOptions: opts([["no_address", "Quick entry (no address)"], ["with_address", "With address"]]) },
	"customer-history": { hasSearch: true }
};

export const reportConfig = (t: ReportType): ReportConfig => ({ ...BASE, ...CONFIG[t] });

/** The filters a report starts with: this month (30 days for sales), the first way of grouping, completed bills. */
export function defaultFilters(t: ReportType, today: string): ReportFilters {
	const c = reportConfig(t);
	return {
		from: c.defaultDays ? addDays(today, -(c.defaultDays - 1)) : today.slice(0, 8) + "01",
		to: today,
		branch: "",
		search: "",
		group: "daily",
		groupBy: c.groupByOptions ? c.groupByOptions[0].value : "",
		usage: "high",
		status: "",
		transferType: "",
		productId: "",
		categoryId: "",
		staffId: "",
		paymentMode: ""
	};
}

export interface ReportContext {
	bookings: Booking[];
	customers: Customer[];
	sales: Sale[];
	products: Product[];
	garments: Garment[];
	expenses: Expense[];
	transfers: Transfer[];
	staff: Staff[];
	branches: Branch[];
	discounts: DiscountRequest[];
	cfg: AppSettings;
	/** Whether a record of this branch is in view for the signed-in person. */
	inBranch: (branchId: string | undefined) => boolean;
	today: string;
}

// ---- small helpers ---------------------------------------------------------------------------------------------

const modeKey = (m: string) => PAY_MODES.find(([k, l]) => k === m || l.toLowerCase() === m.toLowerCase())?.[0] ?? m;
const modeName = (m: string) => PAY_MODES.find(([k]) => k === modeKey(m))?.[1] ?? titleCase(m);
const col = (key: string, label: string, type: Col["type"] = "text"): Col => ({ key, label, type });

function weekStart(day: string) {
	const d = new Date(day + "T00:00:00");
	const back = (d.getDay() + 6) % 7;
	return addDays(day, -back);
}

/** The label a date falls under when a report groups by day, week (starting Monday) or month. */
const periodOf = (day: string, g: ReportFilters["group"]) => (g === "monthly" ? day.slice(0, 7) : g === "weekly" ? weekStart(day) : day);

function sumRows(rows: Record<string, Cell>[], key: string) {
	return round2(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0));
}

/** Applies the search and adds the totals row (the sum of every money and number column). */
function finish(title: string, columns: Col[], all: Record<string, Cell>[], f: ReportFilters, opt: { totalRows?: Record<string, Cell>[]; skip?: string[]; note?: string } = {}): ReportData {
	const q = f.search.trim().toLowerCase();
	const rows = q ? all.filter((r) => Object.values(r).join(" ").toLowerCase().includes(q)) : all;
	const base = opt.totalRows ? (q ? opt.totalRows.filter((r) => Object.values(r).join(" ").toLowerCase().includes(q)) : opt.totalRows) : rows;
	const first = columns[0].key;
	const totals: Record<string, Cell> = { [first]: "Total" };
	columns.forEach((c) => { if ((c.type === "money" || c.type === "number") && !opt.skip?.includes(c.key)) totals[c.key] = sumRows(base, c.key); });
	return { title, columns, rows, totals: rows.length ? totals : null, note: opt.note };
}

// ---- the reports -----------------------------------------------------------------------------------------------

export function buildReport(type: ReportType, f: ReportFilters, ctx: ReportContext): ReportData {
	const inDates = (day: string) => !!day && day >= f.from && day <= f.to;
	const branchOk = (id: string | undefined) => ctx.inBranch(id) && (!f.branch || id === f.branch);
	const custName = (id: string) => ctx.customers.find((c) => c.id === id)?.name ?? "";
	const custOf = (id: string) => ctx.customers.find((c) => c.id === id);
	const branchName = (id: string) => ctx.branches.find((b) => b.id === id)?.name ?? "";
	const idOfName = (n: string) => ctx.branches.find((b) => b.name === n)?.id;
	const bookings = ctx.bookings.filter((b) => branchOk(b.branch));
	const counted = (b: Booking) => !!b.invoice && b.invoice.status !== "cancelled" && b.invoice.status !== "changed";

	switch (type) {
		case "billing": {
			const st = f.status.trim().toLowerCase();
			const list = bookings.filter((b) => b.invoice && inDates(b.invoice.date) && (!st || b.invoice.status === st));
			const rows = list.map((b) => ({ invoice: b.invoice!.no, date: b.invoice!.date, customer: custName(b.cust), booking: b.id, status: titleCase(b.invoice!.status), subtotal: b.invoice!.sub, discount: b.invoice!.discount, tax: b.invoice!.tax, total: invTotal(b), paid: paidOf(b), balance: balOf(b) }));
			const keep = list.filter(counted).map((b) => b.invoice!.no);
			return finish("Billing Register", [col("invoice", "Invoice"), col("date", "Date", "date"), col("customer", "Customer"), col("booking", "Booking"), col("status", "Status"), col("subtotal", "Subtotal", "money"), col("discount", "Discount", "money"), col("tax", "Tax", "money"), col("total", "Total", "money"), col("paid", "Paid", "money"), col("balance", "Balance", "money")], rows, f, { totalRows: rows.filter((r) => keep.includes(String(r.invoice))), note: "Totals leave out cancelled and replaced invoices." });
		}

		case "payment": {
			const rows: Record<string, Cell>[] = [
				...bookings.flatMap((b) => (b.invoice?.payments ?? []).filter((p) => inDates(p.date)).map((p) => ({ date: p.date, reference: b.invoice!.no, customer: custName(b.cust), type: "Invoice", mode: modeName(p.mode), detail: p.ref, amount: p.amt }))),
				...ctx.sales.filter((s) => branchOk(s.branch) && s.status === "completed").flatMap((s) => (s.payments ?? []).filter((p) => inDates(p.at ?? s.date)).map((p) => ({ date: p.at ?? s.date, reference: s.id, customer: s.cust, type: "Sale", mode: modeName(p.mode), detail: p.bank ?? p.ref ?? "", amount: p.amt })))
			].sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1));
			return finish("Payment Register", [col("date", "Paid on", "date"), col("reference", "Reference"), col("customer", "Customer"), col("type", "Type"), col("mode", "Mode"), col("detail", "Bank / reference"), col("amount", "Amount", "money")], rows, f);
		}

		case "expense": {
			const list = ctx.expenses.filter((e) => branchOk(e.branch) && inDates(e.date));
			const g = f.groupBy || "register";
			if (g === "register") {
				const rows = list.map((e) => ({ date: e.date, code: e.code, category: e.cat, mode: modeName(e.mode), branch: branchName(e.branch), notes: e.notes, amount: e.amount })).sort((a, b) => (a.date < b.date ? 1 : -1));
				return finish("Expense Register", [col("date", "Date", "date"), col("code", "Expense"), col("category", "Category"), col("mode", "Mode"), col("branch", "Branch"), col("notes", "Notes"), col("amount", "Amount", "money")], rows, f);
			}
			const key = (e: Expense) => (g === "day" ? e.date : g === "month" ? e.date.slice(0, 7) : g === "category" ? e.cat : branchName(e.branch));
			const label = g === "day" ? "Day" : g === "month" ? "Month" : g === "category" ? "Category" : "Branch";
			const rows = [...new Set(list.map(key))].sort().reverse().map((k) => { const m = list.filter((e) => key(e) === k); return { group: k, count: m.length, amount: round2(m.reduce((s, e) => s + e.amount, 0)) }; });
			return finish("Expense " + label + " Summary", [col("group", label), col("count", "Expenses", "number"), col("amount", "Amount", "money")], rows, f);
		}

		case "booking": {
			const st = f.status.trim();
			const list = bookings.filter((b) => inDates(b.booked) && (!st || (st === "overdue" ? effStatus(b, ctx.cfg) === "overdue" : b.status === st)));
			const rows = list.map((b) => ({ booking: b.id, date: b.booked, customer: custName(b.cust), phone: custOf(b.cust)?.phone ?? "", pickup: b.pickup, ret: b.ret, status: titleCase(effStatus(b, ctx.cfg)), items: b.items.filter((i) => i.status !== "removed").length, staff: b.staff, total: invTotal(b) }));
			return finish("Booking Register", [col("booking", "Booking"), col("date", "Booked on", "date"), col("customer", "Customer"), col("phone", "Phone"), col("pickup", "Pickup", "date"), col("ret", "Return", "date"), col("status", "Status"), col("items", "Items", "number"), col("staff", "Sales person"), col("total", "Total", "money")], rows, f);
		}

		case "transfer": {
			const list = ctx.transfers.filter((t) => (ctx.inBranch(idOfName(t.from)) || ctx.inBranch(idOfName(t.to))) && (!f.branch || idOfName(t.from) === f.branch || idOfName(t.to) === f.branch) && inDates(t.date) && (!f.status || t.status === f.status) && (!f.transferType || t.type === f.transferType));
			const rows = list.map((t) => ({ date: t.date, kind: titleCase(t.kind), item: t.code + " " + t.name, from: t.from, to: t.to, type: titleCase(t.type), expected: t.expected, returned: t.returned, units: t.qty, status: titleCase(t.status), by: t.by }));
			return finish("Transfer Register", [col("date", "Transferred", "date"), col("kind", "Kind"), col("item", "Item"), col("from", "From"), col("to", "To"), col("type", "Type"), col("expected", "Expected return", "date"), col("returned", "Returned", "date"), col("units", "Units", "number"), col("status", "Status"), col("by", "Created by")], rows, f);
		}

		case "stock": {
			const list = ctx.garments.filter((g) => g.active && branchOk(g.branch));
			const rows = list.map((g) => ({ barcode: g.bc, garment: g.name, category: g.cat, branch: branchName(g.branch), status: titleCase(g.status), rent: g.rent, rentals: g.rents }));
			return finish("Stock Report", [col("barcode", "Barcode"), col("garment", "Garment"), col("category", "Category"), col("branch", "Branch"), col("status", "Status"), col("rent", "Rent", "money"), col("rentals", "Rentals", "number")], rows, f, { skip: ["rent"] });
		}

		case "product-usage": {
			const g = f.groupBy || "garment";
			const live = ctx.garments.filter((x) => branchOk(x.branch));
			const used = (id: string) => bookings.filter((b) => b.status !== "cancelled" && b.items.some((i) => i.gid === id && i.status !== "removed"));
			const stat = (x: Garment) => { const m = used(x.id); const inP = m.filter((b) => inDates(b.pickup)); return { total: x.rents, inPeriod: inP.length, last: m.map((b) => b.pickup).sort().pop() ?? "" }; };
			if (g === "garment") {
				const list = live.filter((x) => (f.usage === "removed" ? !x.active : f.usage === "damaged_retired" ? x.status === "damaged" || x.status === "retired" : x.active));
				const rows = list.map((x) => { const s = stat(x); return { barcode: x.bc, garment: x.name, branch: branchName(x.branch), total: s.total, inPeriod: s.inPeriod, last: s.last }; });
				rows.sort((a, b) => (f.usage === "low" ? a.inPeriod - b.inPeriod || a.total - b.total : f.usage === "high" ? b.inPeriod - a.inPeriod || b.total - a.total : String(a.garment).localeCompare(String(b.garment))));
				return finish("Product Usage", [col("barcode", "Barcode"), col("garment", "Garment"), col("branch", "Branch"), col("total", "Total rentals", "number"), col("inPeriod", "In period", "number"), col("last", "Last rented", "date")], rows, f);
			}
			if (g === "product") {
				const names = [...new Set(live.filter((x) => x.active).map((x) => x.name))];
				const rows = names.map((n) => { const m = live.filter((x) => x.active && x.name === n); const s = m.map(stat); return { product: n, garments: m.length, total: s.reduce((t, v) => t + v.total, 0), inPeriod: s.reduce((t, v) => t + v.inPeriod, 0) }; }).sort((a, b) => b.inPeriod - a.inPeriod || b.total - a.total);
				return finish("Product Usage by Product", [col("product", "Product"), col("garments", "Garments", "number"), col("total", "Total rentals", "number"), col("inPeriod", "In period", "number")], rows, f);
			}
			const rows = ctx.branches.filter((b) => branchOk(b.id)).map((b) => { const m = live.filter((x) => x.active && x.branch === b.id); const s = m.map(stat); const total = s.reduce((t, v) => t + v.total, 0); return { branch: b.name, garments: m.length, total, inPeriod: s.reduce((t, v) => t + v.inPeriod, 0), avg: m.length ? round2(total / m.length) : 0 }; });
			return finish("Product Usage by Branch", [col("branch", "Branch"), col("garments", "Garments", "number"), col("total", "Total rentals", "number"), col("inPeriod", "In period", "number"), col("avg", "Average per garment", "number")], rows, f, { skip: ["avg"] });
		}

		case "staff-performance": {
			const g = f.groupBy || "staff";
			const mine = bookings.filter((b) => b.status !== "cancelled" && inDates(b.booked));
			const sold = ctx.sales.filter((s) => branchOk(s.branch) && s.status === "completed" && inDates(s.date));
			const saleSum = (s: Sale) => s.total ?? s.items.reduce((t, i) => t + i[1] * i[2], 0);
			if (g === "staff") {
				const people = ctx.staff.filter((s) => ctx.inBranch(s.branch || undefined) && (!f.branch || s.branch === f.branch) && (s.active || mine.some((b) => b.staff === s.name)));
				const rows = people.map((p) => { const bk = mine.filter((b) => b.staff === p.name); const sl = sold.filter((s) => s.staff === p.name); return { staff: p.name, role: p.role, branch: branchName(p.branch), bookings: bk.length, bulk: bk.filter((b) => b.bulk).length, value: round2(bk.reduce((t, b) => t + invTotal(b), 0)), sales: sl.length, salesValue: round2(sl.reduce((t, s) => t + saleSum(s), 0)) }; });
				return finish("Staff Performance", [col("staff", "Staff"), col("role", "Role"), col("branch", "Branch"), col("bookings", "Bookings", "number"), col("bulk", "Bulk", "number"), col("value", "Booking value", "money"), col("sales", "Sales", "number"), col("salesValue", "Sales value", "money")], rows, f);
			}
			const rows = ctx.branches.filter((b) => branchOk(b.id)).map((br) => { const bk = mine.filter((b) => b.branch === br.id); const sl = sold.filter((s) => s.branch === br.id); return { branch: br.name, bookings: bk.length, bulk: bk.filter((b) => b.bulk).length, value: round2(bk.reduce((t, b) => t + invTotal(b), 0)), sales: sl.length, salesValue: round2(sl.reduce((t, s) => t + saleSum(s), 0)) }; });
			return finish("Staff Performance by Branch", [col("branch", "Branch"), col("bookings", "Bookings", "number"), col("bulk", "Bulk", "number"), col("value", "Booking value", "money"), col("sales", "Sales", "number"), col("salesValue", "Sales value", "money")], rows, f);
		}

		case "discount-staff":
		case "discount-date": {
			// A discount request belongs to the day and branch of the invoice it is for.
			const list = ctx.discounts.map((d) => ({ d, b: ctx.bookings.find((x) => x.invoice?.no === d.invoice) })).filter((x) => x.b && branchOk(x.b.branch) && inDates(x.b.invoice!.date));
			const approved = (x: (typeof list)[number]) => x.d.status === "approved";
			if (type === "discount-staff") {
				const names = [...new Set(list.map((x) => x.d.by))].sort();
				const rows = names.map((n) => { const m = list.filter((x) => x.d.by === n); return { staff: n, requests: m.length, approved: m.filter(approved).length, rejected: m.filter((x) => x.d.status === "rejected").length, pending: m.filter((x) => x.d.status === "pending").length, amount: round2(m.filter(approved).reduce((t, x) => t + x.d.amount, 0)) }; });
				return finish("Discount by Staff", [col("staff", "Staff"), col("requests", "Requests", "number"), col("approved", "Approved", "number"), col("rejected", "Rejected", "number"), col("pending", "Pending", "number"), col("amount", "Approved amount", "money")], rows, f);
			}
			const keys = [...new Set(list.map((x) => periodOf(x.b!.invoice!.date, f.group)))].sort().reverse();
			const rows = keys.map((k) => { const m = list.filter((x) => periodOf(x.b!.invoice!.date, f.group) === k); return { period: k, requests: m.length, asked: round2(m.reduce((t, x) => t + x.d.amount, 0)), approved: m.filter(approved).length, amount: round2(m.filter(approved).reduce((t, x) => t + x.d.amount, 0)) }; });
			return finish("Discount by Date", [col("period", f.group === "daily" ? "Day" : f.group === "weekly" ? "Week of" : "Month"), col("requests", "Requests", "number"), col("asked", "Requested amount", "money"), col("approved", "Approved", "number"), col("amount", "Approved amount", "money")], rows, f);
		}

		case "customer": {
			const rentals = ctx.customers.filter((c) => c.type === "rental" && branchOk(c.branch));
			const inPeriod = (c: Customer) => inDates(c.since) || bookings.some((b) => b.cust === c.id && inDates(b.booked));
			const withAddress = f.status === "with_address";
			const rows = rentals.filter(inPeriod).map((c) => { const bk = bookings.filter((b) => b.cust === c.id && b.status !== "cancelled" && inDates(b.booked)); return { customer: c.name, code: c.code, phone: c.phone, ...(withAddress ? { email: c.email, city: c.city, address: c.address, idProof: c.idType ? c.idType + (c.idNo ? " " + c.idNo : "") : "" } : {}), bookings: bk.length, billing: round2(bk.reduce((t, b) => t + invTotal(b), 0)), outstanding: round2(bk.reduce((t, b) => t + balOf(b), 0)) }; });
			const cols = [col("customer", "Customer"), col("code", "ID"), col("phone", "Phone"), ...(withAddress ? [col("email", "Email"), col("city", "City"), col("address", "Address"), col("idProof", "ID proof")] : []), col("bookings", "Bookings", "number"), col("billing", "Billing", "money"), col("outstanding", "Outstanding", "money")];
			return finish("Customer Report", cols, rows, f);
		}

		case "customer-history": {
			const rows = ctx.customers.map((c) => ({ c, bk: bookings.filter((b) => b.cust === c.id && inDates(b.booked)) })).filter((x) => x.bk.length).map(({ c, bk }) => {
				const live = bk.filter((b) => b.status !== "cancelled");
				const days = bk.map((b) => b.booked).sort();
				return { customer: c.name, phone: c.phone, bookings: bk.length, billing: round2(live.reduce((t, b) => t + invTotal(b), 0)), paid: round2(live.reduce((t, b) => t + paidOf(b), 0)), outstanding: round2(live.reduce((t, b) => t + balOf(b), 0)), first: days[0], last: days[days.length - 1] };
			}).sort((a, b) => b.billing - a.billing);
			return finish("Customer History", [col("customer", "Customer"), col("phone", "Phone"), col("bookings", "Bookings", "number"), col("billing", "Billing", "money"), col("paid", "Paid", "money"), col("outstanding", "Outstanding", "money"), col("first", "First booking", "date"), col("last", "Last booking", "date")], rows, f);
		}

		case "sales": {
			const productOf = (it: Sale["items"][number]) => ctx.products.find((p) => (it[3] ? p.id === it[3] : p.name === it[0]));
			const status = f.status || "completed";
			const list = ctx.sales.filter((s) => branchOk(s.branch) && inDates(s.date) && (status === "all" || s.status === status)
				&& (!f.staffId || s.staff === f.staffId)
				&& (!f.paymentMode || (s.payments?.length ? s.payments.some((p) => modeKey(p.mode) === f.paymentMode) : modeKey(s.mode) === f.paymentMode))
				&& (!f.productId || s.items.some((it) => productOf(it)?.id === f.productId))
				&& (!f.categoryId || s.items.some((it) => productOf(it)?.cat === f.categoryId)));
			const total = (s: Sale) => s.total ?? round2(s.items.reduce((t, i) => t + i[1] * i[2], 0));
			const sub = (s: Sale) => round2(s.items.reduce((t, i) => t + i[1] * i[2], 0));
			const lines = list.flatMap((s) => s.items.filter((it) => (!f.productId || productOf(it)?.id === f.productId) && (!f.categoryId || productOf(it)?.cat === f.categoryId)).map((it) => ({ s, name: productOf(it)?.name ?? it[0], sku: productOf(it)?.sku ?? "", cat: productOf(it)?.cat ?? "Other", qty: it[1], amount: round2(it[1] * it[2]) })));
			const g = f.groupBy || "period";
			const bills = (m: Sale[]) => m.length;
			const money = (m: Sale[]) => round2(m.reduce((t, s) => t + total(s), 0));

			if (g === "period") {
				const keys = [...new Set(list.map((s) => periodOf(s.date, f.group)))].sort().reverse();
				const rows = keys.map((k) => { const m = list.filter((s) => periodOf(s.date, f.group) === k); return { period: k, bills: bills(m), subtotal: round2(m.reduce((t, s) => t + sub(s), 0)), discount: round2(m.reduce((t, s) => t + (s.discount ?? 0), 0)), tax: round2(m.reduce((t, s) => t + (s.tax ?? 0), 0)), total: money(m) }; });
				return finish("Sales Report", [col("period", f.group === "daily" ? "Day" : f.group === "weekly" ? "Week of" : "Month"), col("bills", "Bills", "number"), col("subtotal", "Subtotal", "money"), col("discount", "Discount", "money"), col("tax", "Tax", "money"), col("total", "Total", "money")], rows, f);
			}
			const by = (key: (s: Sale) => string) => [...new Set(list.map(key))].sort().map((k) => { const m = list.filter((s) => key(s) === k); return { k, bills: bills(m), total: money(m) }; });
			if (g === "staff") return finish("Sales by Staff", [col("k", "Staff"), col("bills", "Bills", "number"), col("total", "Total", "money")], by((s) => s.staff), f);
			if (g === "branch") return finish("Sales by Branch", [col("k", "Branch"), col("bills", "Bills", "number"), col("total", "Total", "money")], by((s) => branchName(s.branch)), f);
			if (g === "customer") return finish("Sales by Customer", [col("k", "Customer"), col("bills", "Bills", "number"), col("total", "Total", "money")], by((s) => s.cust), f);
			const grouped = (key: (l: (typeof lines)[number]) => string) => [...new Set(lines.map(key))].sort().map((k) => { const m = lines.filter((l) => key(l) === k); return { k, qty: m.reduce((t, l) => t + l.qty, 0), amount: round2(m.reduce((t, l) => t + l.amount, 0)) }; });
			if (g === "product") {
				const rows = [...new Set(lines.map((l) => l.name))].sort().map((n) => { const m = lines.filter((l) => l.name === n); return { product: n, sku: m[0].sku, qty: m.reduce((t, l) => t + l.qty, 0), amount: round2(m.reduce((t, l) => t + l.amount, 0)) }; });
				return finish("Sales by Product", [col("product", "Product"), col("sku", "SKU"), col("qty", "Quantity", "number"), col("amount", "Amount", "money")], rows, f);
			}
			if (g === "category") return finish("Sales by Category", [col("k", "Category"), col("qty", "Quantity", "number"), col("amount", "Amount", "money")], grouped((l) => l.cat), f);
			const two = (item: (l: (typeof lines)[number]) => string) => {
				const keys = [...new Set(lines.map((l) => branchName(l.s.branch) + "\u0000" + item(l)))].sort();
				return keys.map((k) => { const [b, i] = k.split("\u0000"); const m = lines.filter((l) => branchName(l.s.branch) === b && item(l) === i); return { branch: b, item: i, qty: m.reduce((t, l) => t + l.qty, 0), amount: round2(m.reduce((t, l) => t + l.amount, 0)) }; });
			};
			return g === "branch_product"
				? finish("Sales by Branch and Product", [col("branch", "Branch"), col("item", "Product"), col("qty", "Quantity", "number"), col("amount", "Amount", "money")], two((l) => l.name), f)
				: finish("Sales by Branch and Category", [col("branch", "Branch"), col("item", "Category"), col("qty", "Quantity", "number"), col("amount", "Amount", "money")], two((l) => l.cat), f);
		}
	}
}
