// Mirrors :root in mobile-design/index.html
export const lightColors = {
	bg: "#f5f3ef",
	surface: "#ffffff",
	surface2: "#faf9f6",
	border: "#e4dfd6",
	text: "#1d2333",
	muted: "#6b7280",
	primary: "#1c2541",
	header: "#1c2541",
	onHeader: "#ffffff",
	onPrimary: "#ffffff",
	accent: "#6c8ae4",
	accentSoft: "#e1e8fb",
	success: "#1f8a5b",
	warning: "#b7791f",
	danger: "#c0392b",
	info: "#2b6cb0",
	focus: "#6c8ae4",
	statusAvailable: "#1f8a5b",
	statusBooked: "#2b6cb0",
	statusReady: "#5b4bc4",
	statusDelivered: "#8e44ad",
	statusReturned: "#0f8b8d",
	statusInspection: "#b7791f",
	statusDamaged: "#c0392b",
	statusRetired: "#6b7280",
	statusOverdue: "#9b1c1c",
	tabIdle: "#ebecf1",
	warningText: "#8f5d14",
	link: "#2b6cb0",
	scrim: "rgba(10, 14, 28, 0.5)",
	white: "#ffffff",
	loginTop: "#141a30",
	loginBottom: "#1c2541",
	loginMuted: "#aab0c8"
};

export type ColorName = keyof typeof lightColors;
export type Palette = Record<ColorName, string>;

// Mirrors :root[data-theme="dark"]
export const darkColors: Palette = {
	...lightColors,
	bg: "#10131f",
	surface: "#181c2c",
	surface2: "#1d2235",
	border: "#2b3149",
	text: "#e8eaf3",
	muted: "#9aa1b8",
	primary: "#ffffff",
	onPrimary: "#10131f",
	accent: "#c9a56b",
	accentSoft: "#2c2619",
	success: "#3fb67f",
	warning: "#e0a53d",
	danger: "#ec6a5b",
	info: "#5aa3e6",
	tabIdle: "#272d45",
	warningText: "#e0a53d",
	link: "#c9a56b",
	statusBooked: "#5aa3e6",
	statusReady: "#a397f0",
	statusDelivered: "#c38be0",
	statusReturned: "#3cc2c4",
	statusOverdue: "#ec6a5b"
};

export const radius = { sm: 6, md: 10, lg: 16, hero: 28, sheet: 22, pill: 999 };

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, screenX: 16 };

export const sizes = { control: 44, tabbar: 78, tabHeight: 64, header: 76 };

export const fontSize = { xxs: 9, xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 18, xxl: 20, display: 24, hero: 28 };

export const fontWeight = { regular: "400", medium: "500", semibold: "600", bold: "700", heavy: "800" } as const;
