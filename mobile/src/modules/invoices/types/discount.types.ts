export interface DiscountRequest {
	id: string;
	invoice: string;
	cust: string;
	pct: number;
	amount: number;
	by: string;
	reason: string;
	status: "pending" | "approved" | "rejected";
	/** Who decided, the day, and the note (an optional one on approval, the required reason on rejection). */
	decidedBy?: string;
	decidedOn?: string;
	note?: string;
}
