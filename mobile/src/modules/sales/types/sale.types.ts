export interface Product {
	id: string;
	sku: string;
	name: string;
	cat: string;
	price: number;
	stock: number;
}

export interface SalePayment {
	mode: string;
	amt: number;
	bank?: string;
	ref?: string;
}

export interface Sale {
	id: string;
	/** The branch the sale was made at. */
	branch: string;
	date: string;
	cust: string;
	staff: string;
	items: [name: string, qty: number, price: number][];
	mode: string;
	status: "completed" | "cancelled";
	notes: string;
	/** Discount taken off the subtotal, before tax. Sales recorded before discounts existed have none. */
	discount?: number;
	/** Tax rate charged, and the tax amount. */
	taxPct?: number;
	tax?: number;
	/** The amount charged. When missing, the sale is the plain sum of its lines. */
	total?: number;
	payments?: SalePayment[];
	/** Why the sale was cancelled, kept apart from the notes written when it was made. */
	cancelReason?: string;
}

export interface CartLine {
	id: string;
	name: string;
	price: number;
	qty: number;
}
