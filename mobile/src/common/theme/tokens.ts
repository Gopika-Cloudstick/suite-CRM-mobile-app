// Tonal palette built on the Midnight blue (#0a0a45). Midnight is kept for the main actions (buttons, active tab, links); gradients (see below) fill buttons, the scan button, the hero card and tiles; the lighter shades (shade1 to shade4) are used for icons, avatars and bars on neutral, cool-grey surfaces. Slate is the neutral and warning
// everything else uses lighter shades of the same blue (shade1 to shade4) on neutral, cool-grey surfaces. Slate is the neutral and warning
// tone, red is for danger only.
export const lightColors = {
	bg: "#f6f7fb",
	surface: "#ffffff",
	surface2: "#f1f2f8",
	border: "#e5e7f0",
	text: "#12163a",
	muted: "#6b7088",
	primary: "#0a0a45",
	shade1: "#6767c2",
	shade2: "#2c2ca0",
	shade3: "#1c1c86",
	shade4: "#aaaadd",
	header: "#f6f7fb",
	onHeader: "#12163a",
	onPrimary: "#ffffff",
	accent: "#0a0a45",
	accentSoft: "#e6e6f4",
	success: "#1c1c86",
	warning: "#475569",
	danger: "#dc2626",
	info: "#2c2ca0",
	focus: "#2c2ca0",
	statusAvailable: "#475569",
	statusBooked: "#6767c2",
	statusReady: "#2c2ca0",
	statusDelivered: "#0a0a45",
	statusReturned: "#64748b",
	statusInspection: "#64748b",
	statusDamaged: "#dc2626",
	statusRetired: "#94a3b8",
	statusOverdue: "#dc2626",
	tabIdle: "#eceef6",
	warningText: "#334155",
	link: "#0a0a45",
	scrim: "rgba(18, 22, 58, 0.5)",
	white: "#ffffff",
	loginTop: "#05052b",
	loginBottom: "#1c1c86",
	loginMuted: "#aab4cf"
};

export type ColorName = keyof typeof lightColors;
export type Palette = Record<ColorName, string>;

// Dark theme: the same blues, lifted so they read on deep navy-grey surfaces.
export const darkColors: Palette = {
	...lightColors,
	bg: "#0c0f22",
	header: "#0c0f22",
	onHeader: "#e8ebf8",
	surface: "#141831",
	surface2: "#1a1f3c",
	border: "#262c52",
	text: "#e8ebf8",
	muted: "#9aa0c0",
	primary: "#7f8df0",
	shade1: "#a6b0f5",
	shade2: "#7f8df0",
	shade3: "#5b6ae0",
	shade4: "#3a4390",
	onPrimary: "#0c0f22",
	accent: "#7f8df0",
	accentSoft: "#1f2650",
	success: "#7f8df0",
	warning: "#94a3b8",
	danger: "#f87171",
	info: "#7f8df0",
	focus: "#7f8df0",
	tabIdle: "#1f2547",
	warningText: "#cbd5e1",
	link: "#a6b0f5",
	statusAvailable: "#94a3b8",
	statusBooked: "#a6b0f5",
	statusReady: "#7f8df0",
	statusDelivered: "#5b6ae0",
	statusReturned: "#94a3b8",
	statusInspection: "#94a3b8",
	statusDamaged: "#f87171",
	statusRetired: "#64748b",
	statusOverdue: "#f87171"
};

export const radius = { sm: 8, md: 12, lg: 16, hero: 22, sheet: 24, pill: 999 };

export const spacing = { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32, screenX: 16 };

export const sizes = { control: 44, button: 40, buttonSm: 32, tabbar: 100, tabHeight: 72, header: 56 };

export const fontSize = { xxs: 9, xs: 11, sm: 12, md: 13, base: 14, lg: 16, xl: 18, xxl: 22, display: 26, hero: 30 };

export const fontWeight = { regular: "400", medium: "500", semibold: "600", bold: "700", heavy: "800" } as const;

// Colour gradients, top-left to bottom-right. `primary` fills buttons and the scan button; `soft` is a light tint for icon tiles and avatars;
// `hero` is the deep gradient of the Pipeline card.
export const lightGradients = {
	primary: ["#2c2ca0", "#0a0a45"],
	soft: ["#f4f4fc", "#dcdcf1"],
	hero: ["#1c1c86", "#05052b"]
} as const;
export const darkGradients = {
	primary: ["#93a0f7", "#5b6ae0"],
	soft: ["#283163", "#1b2248"],
	hero: ["#1c1c86", "#05052b"]
} as const;
export type Gradients = { readonly [K in keyof typeof lightGradients]: readonly string[] };
