export interface DiscountRequest {
	id: string;
	invoice: string;
	cust: string;
	/** The discount as a percentage of the invoice subtotal (also for a fixed amount). */
	pct: number;
	amount: number;
	/** Asked as a percentage, or as a fixed amount (tax included). */
	type: "percent" | "amount";
	by: string;
	/** The role of the person who asked, and the highest discount they could give on their own when they asked. */
	role: string;
	limit: number;
	/** Why: the category (a key of DISCOUNT_REASONS, empty for older requests) and what the person wrote. */
	category: string;
	reason: string;
	/** Who the discount is given in the name of ("care of"). */
	careOf: string;
	/** When it was asked: "YYYY-MM-DD HH:mm". */
	at: string;
	status: "pending" | "approved" | "rejected";
	/** Who decided, when ("YYYY-MM-DD HH:mm"), and the note (an optional one on approval, the required reason on rejection). */
	decidedBy?: string;
	decidedOn?: string;
	note?: string;
}
