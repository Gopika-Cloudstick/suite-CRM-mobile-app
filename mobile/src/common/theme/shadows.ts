import { Platform, type ViewStyle } from "react-native";

type Level = "sm" | "md" | "tab";

const levels: Record<Level, { opacity: number; radius: number; y: number; elevation: number }> = {
	sm: { opacity: 0.05, radius: 6, y: 2, elevation: 1 },
	md: { opacity: 0.08, radius: 16, y: 6, elevation: 3 },
	tab: { opacity: 0.14, radius: 24, y: 8, elevation: 12 }
};

// Neutral slate shadows, so cards lift off the page without a coloured edge.
export function shadow(level: Level): ViewStyle {
	const l = levels[level];
	if (Platform.OS === "android") return { elevation: l.elevation, shadowColor: "#0f172a" };
	return { shadowColor: "#0f172a", shadowOpacity: l.opacity, shadowRadius: l.radius, shadowOffset: { width: 0, height: l.y } };
}
