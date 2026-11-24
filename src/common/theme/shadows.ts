import { Platform, type ViewStyle } from "react-native";

type Level = "sm" | "md" | "tab";

const levels: Record<Level, { opacity: number; radius: number; y: number; elevation: number }> = {
	sm: { opacity: 0.06, radius: 2, y: 1, elevation: 1 },
	md: { opacity: 0.1, radius: 14, y: 6, elevation: 4 },
	tab: { opacity: 0.18, radius: 24, y: 10, elevation: 10 }
};

export function shadow(level: Level): ViewStyle {
	const l = levels[level];
	if (Platform.OS === "android") return { elevation: l.elevation };
	return { shadowColor: "#141a30", shadowOpacity: l.opacity, shadowRadius: l.radius, shadowOffset: { width: 0, height: l.y } };
}
