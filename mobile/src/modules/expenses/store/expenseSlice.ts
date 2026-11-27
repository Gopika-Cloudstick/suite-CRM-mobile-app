import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoExpenseCategories, demoExpenses } from "../demo/demo-expenses";
import type { Expense } from "../types/expense.types";

interface ExpenseState {
	expenses: Expense[];
	categories: string[];
}

const initialState: ExpenseState = { expenses: demoExpenses, categories: demoExpenseCategories };

const expenseSlice = createSlice({
	name: "expenses",
	initialState,
	reducers: {
		addExpense(state, action: PayloadAction<Expense>) {
			state.expenses.unshift(action.payload);
		}
	}
});

export const { addExpense } = expenseSlice.actions;
export default expenseSlice.reducer;
