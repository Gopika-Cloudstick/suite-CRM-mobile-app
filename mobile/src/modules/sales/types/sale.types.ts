export interface Product {
	id: string;
	sku: string;
	name: string;
	cat: string;
	brand: string;
	size: string;
	color: string;
	/** What the shop paid for one, and what it sells for. */
	cost: number;
	price: number;
	stock: number;
	/** The branch that holds the stock. */
	branch: string;
	/** false once the product is switched off: it cannot be sold. */
	active: boolean;
	/** A photo of the product (a local file address). */
	image?: string;
	created: string;
}

export interface SaleCategory {
	name: string;
	active: boolean;
	image?: string;
}

export type ProductAction = "created" | "updated" | "stock_adjusted" | "sold" | "sale_cancelled" | "activated" | "deactivated";

/** One line of what happened to a product: added, changed, stock counted, sold ... */
export interface ProductEvent {
	id: string;
	pid: string;
	/** "YYYY-MM-DD HH:mm" */
	at: string;
	action: ProductAction;
	desc: string;
	by: string;
}

export interface SalePayment {
	mode: string;
	amt: number;
	bank?: string;
	ref?: string;
	/** The day it was taken (sales recorded before this was kept have none: the day of the sale). */
	at?: string;
}

export interface Sale {
	id: string;
	/** The branch the sale was made at. */
	branch: string;
	date: string;
	cust: string;
	/** The customer's phone number, when one was given. */
	phone?: string;
	staff: string;
	/** The server id of the sales person, when the server gave one. */
	staffId?: string;
	/** name, quantity, price, and the product sold (sales recorded before products were tracked by id have none). */
	items: [name: string, qty: number, price: number, pid?: string, image?: string][];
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
	cancelledAt?: string;
	/** What was paid back when the sale was cancelled. */
	refunds?: SalePayment[];
}

export interface CartLine {
	id: string;
	name: string;
	price: number;
	qty: number;
}

export interface SizeRow {
	key: number;
	size: string;
	qty: string;
	/** The row of the product being edited (its own size and stock). */
	own?: boolean;
}
