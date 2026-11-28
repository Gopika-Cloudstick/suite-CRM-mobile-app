export type Cell = string | number;

export type ColType = "text" | "money" | "number" | "date";

export interface Col {
	key: string;
	label: string;
	type: ColType;
}

/** One report, ready to show: its columns, its rows (one record each) and the totals row, when it has one. */
export interface ReportData {
	title: string;
	columns: Col[];
	rows: Record<string, Cell>[];
	totals: Record<string, Cell> | null;
	/** A note under the totals (what is left out of them). */
	note?: string;
}

export type ReportType =
	| "sales" | "billing" | "payment" | "expense" | "booking" | "transfer" | "stock"
	| "product-usage" | "staff-performance" | "discount-staff" | "discount-date" | "customer" | "customer-history";

/** What a person can set for a report. Every report uses the dates and branch; the rest depend on the report. */
export interface ReportFilters {
	from: string;
	to: string;
	/** "" = every branch in view. */
	branch: string;
	search: string;
	/** The period of a report that groups by time. */
	group: "daily" | "weekly" | "monthly";
	groupBy: string;
	usage: string;
	status: string;
	transferType: string;
	productId: string;
	categoryId: string;
	staffId: string;
	paymentMode: string;
}

export interface Option {
	value: string;
	label: string;
}

/** Which controls a report offers, as on the website. */
export interface ReportConfig {
	hasSearch: boolean;
	hasGroup: boolean;
	groupByOptions: Option[] | null;
	hasUsage: boolean;
	/** The label of the status filter, when the report has one, and its fixed choices (none = free text). */
	statusLabel: string | null;
	statusOptions: Option[] | null;
	hasTransferType: boolean;
	hasDates: boolean;
	hasSalesFilters: boolean;
	defaultDays: number | null;
}
