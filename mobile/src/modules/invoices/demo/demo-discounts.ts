import type { DiscountRequest } from "../types/discount.types";

export const demoDiscounts: DiscountRequest[] = [
	{ id: "d1", invoice: "INV-3021", cust: "Aarav Mehta", pct: 15, amount: 825, type: "percent", by: "Priya Nair", role: "Sales", limit: 5, category: "loyalty", reason: "Repeat customer, third booking this year", careOf: "", at: "2026-11-22 15:10", status: "pending" },
	{ id: "d2", invoice: "INV-3017", cust: "Diya Nair", pct: 12, amount: 900, type: "percent", by: "Rahul Verma", role: "Sales", limit: 5, category: "festival", reason: "Diwali offer", careOf: "Mr. Nair", at: "2026-11-12 11:40", status: "approved", decidedBy: "Karan Patel", decidedOn: "2026-11-12 12:05", note: "Approved for the festival offer" },
	{ id: "d3", invoice: "INV-3012", cust: "Sana Khan", pct: 20, amount: 1800, type: "amount", by: "Priya Nair", role: "Sales", limit: 5, category: "price", reason: "Another shop quoted less", careOf: "", at: "2026-11-05 17:25", status: "rejected", decidedBy: "Karan Patel", decidedOn: "2026-11-05 18:00", note: "Too high for a price match" }
];
