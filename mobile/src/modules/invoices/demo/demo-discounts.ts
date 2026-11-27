import type { DiscountRequest } from "../types/discount.types";

export const demoDiscounts: DiscountRequest[] = [
	{ id: "d1", invoice: "INV-3021", cust: "Aarav Mehta", pct: 15, amount: 825, by: "Priya Nair", reason: "Loyal or repeat customer", status: "pending" },
	{ id: "d2", invoice: "INV-3017", cust: "Diya Nair", pct: 12, amount: 900, by: "Rahul Verma", reason: "Festival or offer", status: "approved" },
	{ id: "d3", invoice: "INV-3012", cust: "Sana Khan", pct: 20, amount: 1800, by: "Priya Nair", reason: "Price match", status: "rejected" }
];
