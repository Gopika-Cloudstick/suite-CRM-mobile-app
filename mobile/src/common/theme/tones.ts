// Soft blue tints for avatars. Each person always gets the same one (from their name), so a list reads as varied but stays in one family.
const LIGHT = [
	{ bg: "#e6e6f4", fg: "#0a0a45" },
	{ bg: "#e2e2f4", fg: "#1c1c86" },
	{ bg: "#ebebf8", fg: "#2c2ca0" },
	{ bg: "#e4e5f1", fg: "#14143d" }
];
const DARK = [
	{ bg: "#1f2650", fg: "#a6b0f5" },
	{ bg: "#222a58", fg: "#9aa8f2" },
	{ bg: "#1b2248", fg: "#8f9df0" },
	{ bg: "#20284f", fg: "#b3bcf7" }
];

export function toneOf(name: string, dark: boolean) {
	let h = 0;
	for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
	return (dark ? DARK : LIGHT)[h % LIGHT.length];
}

// A soft two-stop gradient from a tint: lighter at the top-left, the tint itself at the bottom-right.
export function soft(hex: string, dark: boolean): string[] {
	const n = parseInt(hex.slice(1), 16);
	const mix = (c: number, t: number) => Math.round(c + ((dark ? 255 : 255) - c) * t);
	const t = dark ? 0.1 : 0.6;
	const r = mix((n >> 16) & 255, t), g = mix((n >> 8) & 255, t), b = mix(n & 255, t);
	return ["#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1), hex];
}
