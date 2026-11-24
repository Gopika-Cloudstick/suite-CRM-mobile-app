export interface DiscountRequest {
	id: string;
	invoice: string;
	cust: string;
	pct: number;
	amount: number;
	by: string;
	reason: string;
	status: "pending" | "approved" | "rejected";
}
