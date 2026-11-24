export interface Product {
	id: string;
	sku: string;
	name: string;
	cat: string;
	price: number;
	stock: number;
}

export interface Sale {
	id: string;
	date: string;
	cust: string;
	staff: string;
	items: [name: string, qty: number, price: number][];
	mode: string;
	status: "completed" | "cancelled";
	notes: string;
}

export interface CartLine {
	id: string;
	name: string;
	price: number;
	qty: number;
}
