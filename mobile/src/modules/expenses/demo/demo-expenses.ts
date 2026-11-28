import type { Expense, ExpenseCategory } from "../types/expense.types";

export const demoExpenseCategories: ExpenseCategory[] = ["Dry cleaning", "Rent", "Salaries", "Packaging", "Utilities", "Repairs", "Marketing"].map((name) => ({ name, active: true }));

const v = (no: string, date: string, by: string, details: string) => ({ no, date, by, details });

export const demoExpenses: Expense[] = [
	{ id: "x1", code: "EXP-0001", date: "2026-11-22", cat: "Dry cleaning", amount: 6400, mode: "bank_transfer", bank: "HDFC Bank", branch: "b1", notes: "Nov batch", voucher: v("VCH-88", "2026-11-22", "Admin User", "NEFT 4471920") },
	{ id: "x2", code: "EXP-0002", date: "2026-11-01", cat: "Rent", amount: 48000, mode: "bank_transfer", bank: "HDFC Bank", branch: "b1", notes: "November rent", voucher: v("VCH-87", "2026-11-01", "Admin User", "NEFT 4398810") },
	{ id: "x3", code: "EXP-0003", date: "2026-10-28", cat: "Packaging", amount: 2150, mode: "cash", branch: "b1", notes: "Garment covers", voucher: null },
	{ id: "x4", code: "EXP-0004", date: "2026-10-25", cat: "Utilities", amount: 7800, mode: "upi", bank: "ICICI Bank", branch: "b1", notes: "Electricity", voucher: v("VCH-85", "2026-10-25", "Admin User", "UPI 88120") },
	{ id: "x5", code: "EXP-0005", date: "2026-11-20", cat: "Utilities", amount: 5200, mode: "upi", bank: "ICICI Bank", branch: "b2", notes: "Electricity, Koramangala", voucher: null },
	{ id: "x6", code: "EXP-0006", date: "2026-11-15", cat: "Repairs", amount: 3100, mode: "cash", branch: "b3", notes: "Mannequin repair", voucher: v("VCH-90", "2026-11-15", "Admin User", "") }
];
