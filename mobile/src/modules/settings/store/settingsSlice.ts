import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { BANKS } from "@/common/config/appConfig";

import type { AppSettings, SettingsState, ThemePref } from "../types/settings.types";

// Mirrors CFG in mobile-design/index.html
const initialState: SettingsState = {
	company: "Urban Club",
	tax: 5,
	advance: 50,
	enforceAdvance: true,
	deposit: true,
	depositPct: 20,
	lateFee: 250,
	lateGraceDays: 0,
	lateCap: 0,
	lateSlabs: [],
	maxDiscountPct: 100,
	bufferDays: 0,
	bulkThreshold: 5,
	bulkRule: "least_open",
	bulkStaffType: "sales",
	pickupReminderDays: 1,
	returnReminderDays: 1,
	requireId: false,
	discountLimit: 10,
	lateFeeType: "daily",
	countryCode: "91",
	terms: "",
	banks: [...BANKS],
	theme: "light",
	branchId: "b1",
	user: "Karan Patel",
	userId: "s4",
	signedIn: false
};

const settingsSlice = createSlice({
	name: "settings",
	initialState,
	reducers: {
		// Signing in sets the person's own branch. A super admin has none, so starts in "All branches".
		signIn(state, action: PayloadAction<{ userId: string; name: string; branch: string }>) {
			state.signedIn = true;
			state.userId = action.payload.userId;
			state.user = action.payload.name;
			state.branchId = action.payload.branch;
		},
		setUserName(state, action: PayloadAction<string>) {
			state.user = action.payload;
		},
		signOut(state) {
			state.signedIn = false;
		},
		setTheme(state, action: PayloadAction<ThemePref>) {
			state.theme = action.payload;
		},
		setBranch(state, action: PayloadAction<string>) {
			state.branchId = action.payload;
		},
		saveSettings(state, action: PayloadAction<Partial<AppSettings>>) {
			Object.assign(state, action.payload);
		}
	}
});

export const { signIn, setUserName, signOut, setTheme, setBranch, saveSettings } = settingsSlice.actions;
export default settingsSlice.reducer;
