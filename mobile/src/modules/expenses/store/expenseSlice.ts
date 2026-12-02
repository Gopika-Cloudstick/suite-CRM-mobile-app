import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { Expense, ExpenseCategory, Voucher } from "../types/expense.types";

interface ExpenseState {
	expenses: Expense[];
	categories: ExpenseCategory[];
}

const initialState: ExpenseState = { expenses: [], categories: [] };

const number = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0;

/** The next expense number: one above the highest in use, so it never repeats after a delete. */
export const nextExpenseCode = (all: Expense[]) => "EXP-" + String(all.reduce((m, e) => Math.max(m, number(e.code)), 0) + 1).padStart(4, "0");

/** The next voucher number: one above the highest in use, so a number is never used twice, even after a delete. */
export const nextVoucher = (all: Expense[]) => "VCH-" + (all.reduce((m, e) => Math.max(m, e.voucher ? number(e.voucher.no) : 0), 0) + 1);

const expenseSlice = createSlice({
	name: "expenses",
	initialState,
	reducers: {
		// The expenses and categories as the server has them.
		expensesLoaded(state, action: PayloadAction<{ expenses: Expense[]; categories: ExpenseCategory[] }>) {
			state.expenses = action.payload.expenses;
			state.categories = action.payload.categories;
		},
		addExpense(state, action: PayloadAction<Expense>) {
			state.expenses.unshift(action.payload);
		},
		updateExpense(state, action: PayloadAction<{ id: string; changes: Partial<Omit<Expense, "id" | "code" | "voucher">> }>) {
			const e = state.expenses.find((x) => x.id === action.payload.id);
			if (e) Object.assign(e, action.payload.changes);
		},
		// An expense with a voucher cannot be deleted: delete the voucher first.
		deleteExpense(state, action: PayloadAction<string>) {
			state.expenses = state.expenses.filter((x) => !(x.id === action.payload && !x.voucher));
		},
		voucherCreated(state, action: PayloadAction<{ id: string; voucher: Voucher }>) {
			const e = state.expenses.find((x) => x.id === action.payload.id);
			if (e && !e.voucher) e.voucher = action.payload.voucher;
		},
		voucherUpdated(state, action: PayloadAction<{ id: string; changes: Partial<Pick<Voucher, "details" | "receipt">> }>) {
			const e = state.expenses.find((x) => x.id === action.payload.id);
			if (e?.voucher) Object.assign(e.voucher, action.payload.changes);
		},
		// The expense stays and a new voucher can be raised for it.
		voucherDeleted(state, action: PayloadAction<string>) {
			const e = state.expenses.find((x) => x.id === action.payload);
			if (e) e.voucher = null;
		},
		categoryAdded(state, action: PayloadAction<string>) {
			state.categories.push({ name: action.payload, active: true });
		},
		// Renaming also renames the category on the expenses that use it.
		categoryRenamed(state, action: PayloadAction<{ from: string; to: string }>) {
			const c = state.categories.find((x) => x.name === action.payload.from);
			if (!c) return;
			c.name = action.payload.to;
			state.expenses.forEach((e) => { if (e.cat === action.payload.from) e.cat = action.payload.to; });
		},
		categoryActiveSet(state, action: PayloadAction<{ name: string; active: boolean }>) {
			const c = state.categories.find((x) => x.name === action.payload.name);
			if (c) c.active = action.payload.active;
		},
		categoryDeleted(state, action: PayloadAction<string>) {
			state.categories = state.categories.filter((c) => c.name !== action.payload);
		}
	}
});

export const { expensesLoaded, addExpense, updateExpense, deleteExpense, voucherCreated, voucherUpdated, voucherDeleted, categoryAdded, categoryRenamed, categoryActiveSet, categoryDeleted } = expenseSlice.actions;
export default expenseSlice.reducer;
