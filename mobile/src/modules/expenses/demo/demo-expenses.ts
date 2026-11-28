import type { Expense } from "../types/expense.types";

export const demoExpenseCategories = ["Dry cleaning", "Rent", "Salaries", "Packaging", "Utilities", "Repairs", "Marketing"];

export const demoExpenses: Expense[] = [
	{ id: "x1", voucher: "VCH-88", date: "2026-11-22", cat: "Dry cleaning", amount: 6400, mode: "bank_transfer", branch: "b1", notes: "Nov batch" },
	{ id: "x2", voucher: "VCH-87", date: "2026-11-01", cat: "Rent", amount: 48000, mode: "bank_transfer", branch: "b1", notes: "November rent" },
	{ id: "x3", voucher: "VCH-86", date: "2026-10-28", cat: "Packaging", amount: 2150, mode: "cash", branch: "b1", notes: "Garment covers" },
	{ id: "x4", voucher: "VCH-85", date: "2026-10-25", cat: "Utilities", amount: 7800, mode: "upi", branch: "b1", notes: "Electricity" },
	{ id: "x5", voucher: "VCH-89", date: "2026-11-20", cat: "Utilities", amount: 5200, mode: "upi", branch: "b2", notes: "Electricity, Koramangala" },
	{ id: "x6", voucher: "VCH-90", date: "2026-11-15", cat: "Repairs", amount: 3100, mode: "cash", branch: "b3", notes: "Mannequin repair" }
];
