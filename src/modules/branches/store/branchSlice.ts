import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { demoBranches, demoFinancialYears } from "../demo/demo-branches";
import type { Branch, FinancialYear } from "../types/branch.types";

interface BranchState {
	branches: Branch[];
	years: FinancialYear[];
}

const initialState: BranchState = { branches: demoBranches, years: demoFinancialYears };

const branchSlice = createSlice({
	name: "branches",
	initialState,
	reducers: {
		saveBranch(state, action: PayloadAction<Branch>) {
			const i = state.branches.findIndex((b) => b.id === action.payload.id);
			if (i >= 0) state.branches[i] = action.payload;
			else state.branches.push(action.payload);
		},
		addYear(state, action: PayloadAction<FinancialYear>) {
			state.years.unshift(action.payload);
		}
	}
});

export const { saveBranch, addYear } = branchSlice.actions;
export default branchSlice.reducer;
