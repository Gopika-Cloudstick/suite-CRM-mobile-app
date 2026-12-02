import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import { nowStamp } from "@/common/utils/format";
import type { Branch, FinancialYear } from "../types/branch.types";

interface BranchState {
	branches: Branch[];
	years: FinancialYear[];
}

const initialState: BranchState = { branches: [], years: [] };

const branchSlice = createSlice({
	name: "branches",
	initialState,
	reducers: {
		branchesLoaded(state, action: PayloadAction<Branch[]>) {
			state.branches = action.payload;
		},
		yearsLoaded(state, action: PayloadAction<FinancialYear[]>) {
			state.years = action.payload;
		},
		saveBranch(state, action: PayloadAction<Branch>) {
			const i = state.branches.findIndex((b) => b.id === action.payload.id);
			if (i >= 0) state.branches[i] = action.payload;
			else state.branches.push(action.payload);
		},
		setBranchActive(state, action: PayloadAction<{ id: string; active: boolean }>) {
			const b = state.branches.find((x) => x.id === action.payload.id);
			if (b) b.active = action.payload.active;
		},
		// An empty prefix goes back to the branch code, as on the website.
		saveBarcode(state, action: PayloadAction<{ id: string; prefix: string; digits: number }>) {
			const b = state.branches.find((x) => x.id === action.payload.id);
			if (!b) return;
			b.prefix = action.payload.prefix || b.code;
			b.barcodeDigits = action.payload.digits;
		},
		branchDeleted(state, action: PayloadAction<string>) {
			state.branches = state.branches.filter((b) => b.id !== action.payload);
		},
		addYear(state, action: PayloadAction<FinancialYear & { by?: string }>) {
			const { by, ...year } = action.payload;
			state.years.unshift({ ...year, log: [{ action: "created", reason: "", by: by ?? "System", at: nowStamp() }] });
		},
		// The label is fixed once the year holds records; the dates can still change. A locked year cannot be edited.
		updateYear(state, action: PayloadAction<{ id: string; label: string; start: string; end: string; by: string }>) {
			const y = state.years.find((x) => x.id === action.payload.id);
			if (!y || y.locked) return;
			y.label = action.payload.label;
			y.start = action.payload.start;
			y.end = action.payload.end;
			(y.log ??= []).push({ action: "updated", reason: "", by: action.payload.by, at: nowStamp() });
		},
		// Unlocking needs a reason, which is kept with the name and the time.
		setYearLock(state, action: PayloadAction<{ id: string; locked: boolean; reason: string; by: string }>) {
			const y = state.years.find((x) => x.id === action.payload.id);
			if (!y || y.locked === action.payload.locked) return;
			y.locked = action.payload.locked;
			(y.log ??= []).push({ action: action.payload.locked ? "locked" : "unlocked", reason: action.payload.reason, by: action.payload.by, at: nowStamp() });
		}
	}
});

export const { yearsLoaded, saveBranch, setBranchActive, saveBarcode, branchDeleted, addYear, updateYear, setYearLock , branchesLoaded } = branchSlice.actions;
export default branchSlice.reducer;
