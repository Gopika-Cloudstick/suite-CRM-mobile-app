// Minimal palette: Royal Blue is the one accent (also used for success), slate for neutral and warning, Coral Red for danger only, Soft White page.
export const lightColors = {
	bg: "#f7f9fc",
	surface: "#ffffff",
	surface2: "#eff4fc",
	border: "#e2e8f3",
	text: "#14213d",
	muted: "#64708a",
	primary: "#2563eb",
	header: "#f7f9fc",
	onHeader: "#14213d",
	onPrimary: "#ffffff",
	accent: "#2563eb",
	accentSoft: "#e3ecfd",
	success: "#1d4ed8",
	warning: "#475569",
	danger: "#ef4444",
	info: "#2563eb",
	focus: "#2563eb",
	statusAvailable: "#475569",
	statusBooked: "#2563eb",
	statusReady: "#2563eb",
	statusDelivered: "#1e3a8a",
	statusReturned: "#475569",
	statusInspection: "#64748b",
	statusDamaged: "#dc2626",
	statusRetired: "#94a3b8",
	statusOverdue: "#dc2626",
	tabIdle: "#e9eef8",
	warningText: "#334155",
	link: "#2563eb",
	scrim: "rgba(20, 33, 61, 0.5)",
	white: "#ffffff",
	loginTop: "#14213d",
	loginBottom: "#1b2d57",
	loginMuted: "#aab4cf"
};

export type ColorName = keyof typeof lightColors;
export type Palette = Record<ColorName, string>;

// Dark theme: the same blue and navy family on deep navy surfaces.
export const darkColors: Palette = {
	...lightColors,
	bg: "#0b1220",
	header: "#0b1220",
	onHeader: "#e8edf7",
	surface: "#131c2e",
	surface2: "#182338",
	border: "#243251",
	text: "#e8edf7",
	muted: "#93a0bd",
	primary: "#3b82f6",
	onPrimary: "#ffffff",
	accent: "#3b82f6",
	accentSoft: "#17284d",
	success: "#60a5fa",
	warning: "#94a3b8",
	danger: "#f87171",
	info: "#60a5fa",
	focus: "#60a5fa",
	tabIdle: "#1d2a45",
	warningText: "#cbd5e1",
	link: "#60a5fa",
	statusAvailable: "#94a3b8",
	statusBooked: "#60a5fa",
	statusReady: "#60a5fa",
	statusDelivered: "#93c5fd",
	statusReturned: "#94a3b8",
	statusInspection: "#94a3b8",
	statusDamaged: "#f87171",
	statusRetired: "#64748b",
	statusOverdue: "#f87171"
};

export const radius = { sm: 8, md: 12, lg: 16, hero: 22, sheet: 24, pill: 999 };

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, screenX: 16 };

export const sizes = { control: 44, button: 40, buttonSm: 32, tabbar: 88, tabHeight: 72, header: 56 };

export const fontSize = { xxs: 9, xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 18, xxl: 22, display: 26, hero: 30 };

export const fontWeight = { regular: "400", medium: "500", semibold: "600", bold: "700", heavy: "800" } as const;
