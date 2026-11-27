export interface AppSettings {
	company: string;
	tax: number;
	advance: number;
	enforceAdvance: boolean;
	deposit: boolean;
	depositPct: number;
	lateFee: number;
	requireId: boolean;
	discountLimit: number;
	lateFeeType: "daily" | "slab";
	countryCode: string;
	terms: string;
	remindersOn: boolean;
	paymentAlerts: boolean;
}

export type ThemePref = "system" | "light" | "dark";

export interface SettingsState extends AppSettings {
	theme: ThemePref;
	branchId: string;
	user: string;
	userId: string;
	signedIn: boolean;
}
