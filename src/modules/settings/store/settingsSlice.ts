import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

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
	requireId: false,
	discountLimit: 10,
	lateFeeType: "daily",
	countryCode: "91",
	terms: "",
	remindersOn: true,
	paymentAlerts: true,
	theme: "system",
	branchId: "b1",
	user: "Karan Patel",
	signedIn: false
};

const settingsSlice = createSlice({
	name: "settings",
	initialState,
	reducers: {
		signIn(state) {
			state.signedIn = true;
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

export const { signIn, signOut, setTheme, setBranch, saveSettings } = settingsSlice.actions;
export default settingsSlice.reducer;
