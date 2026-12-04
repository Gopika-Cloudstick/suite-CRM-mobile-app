/** One pincode and how many customers have it. */
export interface PincodeRow {
	pincode: string;
	total_customers: number;
}

/** The figures above the chart, for the customers matching the filters. */
export interface LocationSummary {
	total_customers: number;
	overall_total: number;
	without_pincode: number;
	unique_pincodes: number;
	highest: PincodeRow | null;
	lowest: PincodeRow | null;
}

/** A customer living in one pincode. */
export interface LocationCustomer {
	id: number | string;
	customer_code?: string | null;
	name: string;
	phone: string;
	email?: string | null;
	city?: string | null;
	created_at?: string | null;
}

export interface Paged<T> {
	data: T[];
	total: number;
	/** Pages the server reports, when it does (the website pages by this). */
	totalPages?: number;
}

/** The filters both pages send to the server; empty ones are left out. */
export interface LocationFilters {
	search: string;
	branch_id: string;
	from_date: string;
	to_date: string;
}

export type LocationSort = "desc" | "asc";
export type LocationReport = "all" | "highest" | "lowest";
