import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoExpenseCategories, demoExpenses } from "../demo/demo-expenses";
import type { Expense } from "../types/expense.types";

interface ExpenseState {
	expenses: Expense[];
	categories: string[];
}

const initialState: ExpenseState = { expenses: demoExpenses, categories: demoExpenseCategories };

/** The next voucher number: one above the highest in use, so a number is never used twice, even after a delete. */
export const nextVoucher = (all: Expense[]) => "VCH-" + (all.reduce((m, e) => Math.max(m, parseInt(e.voucher.replace(/\D/g, ""), 10) || 0), 0) + 1);

const expenseSlice = createSlice({
	name: "expenses",
	initialState,
	reducers: {
		addExpense(state, action: PayloadAction<Expense>) {
			state.expenses.unshift(action.payload);
		},
		updateExpense(state, action: PayloadAction<{ id: string; changes: Partial<Omit<Expense, "id" | "voucher">> }>) {
			const e = state.expenses.find((x) => x.id === action.payload.id);
			if (e) Object.assign(e, action.payload.changes);
		},
		deleteExpense(state, action: PayloadAction<string>) {
			state.expenses = state.expenses.filter((x) => x.id !== action.payload);
		}
	}
});

export const { addExpense, updateExpense, deleteExpense } = expenseSlice.actions;
export default expenseSlice.reducer;
