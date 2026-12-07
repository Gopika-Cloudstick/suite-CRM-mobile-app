import { addDays } from "@/common/utils/format";
import type { Option, ReportConfig, ReportFilters, ReportType } from "../types/report.types";

// ---------------------------------------------------------------------------------------------------------------
// What the Reports screen offers for each report (names, controls, defaults), the same as the website. The reports themselves are always read
// from the server, never calculated on the phone, so their tables are the website's. Every report has the dates and the branch;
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
/** The statuses an invoice can have: the same values the Invoices screen filters by and the server stores. */
export const INVOICE_STATUS = opts([["active", "Active"], ["cancelled", "Cancelled"], ["closed", "Closed"], ["changed", "Changed / Exchange"]]);
export const TRANSFER_TYPES = opts([["temporary", "Temporary"], ["permanent", "Permanent"]]);

const SALES_GROUPS = opts([["period", "Period"], ["product", "Product"], ["staff", "Staff"], ["branch", "Branch"], ["category", "Category"], ["customer", "Customer"], ["branch_product", "Branch + Product"], ["branch_category", "Branch + Category"]]);
const EXPENSE_GROUPS = opts([["register", "Register"], ["day", "Day-wise summary"], ["month", "Monthly summary"], ["category", "Category"], ["branch", "Branch"]]);
const USAGE_GROUPS = opts([["garment", "Garment"], ["product", "Product (rental count)"], ["branch", "Branch"]]);
const STAFF_GROUPS = opts([["staff", "Staff"], ["branch", "Branch"]]);

const BASE: ReportConfig = { hasSearch: false, hasGroup: false, groupByOptions: null, hasUsage: false, statusLabel: null, statusOptions: null, hasTransferType: false, hasDates: true, hasSalesFilters: false, defaultDays: null };

const CONFIG: Partial<Record<ReportType, Partial<ReportConfig>>> = {
	sales: { hasSearch: true, hasGroup: true, groupByOptions: SALES_GROUPS, hasSalesFilters: true, defaultDays: 30 },
	billing: { hasSearch: true, statusLabel: "Invoice status", statusOptions: INVOICE_STATUS },
	payment: { hasSearch: true },
	expense: { hasSearch: true, groupByOptions: EXPENSE_GROUPS },
	booking: { hasSearch: true, statusLabel: "Booking status" },
	transfer: { hasSearch: true, statusLabel: "Transfer status", hasTransferType: true },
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
