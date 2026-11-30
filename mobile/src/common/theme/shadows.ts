import { Platform, type ViewStyle } from "react-native";

type Level = "sm" | "md" | "tab";

const levels: Record<Level, { opacity: number; radius: number; y: number; elevation: number }> = {
	sm: { opacity: 0, radius: 0, y: 0, elevation: 0 },
	md: { opacity: 0.06, radius: 10, y: 3, elevation: 2 },
	tab: { opacity: 0.18, radius: 24, y: 10, elevation: 10 }
};

export function shadow(level: Level): ViewStyle {
	const l = levels[level];
	if (Platform.OS === "android") return { elevation: l.elevation };
	return { shadowColor: "#141a30", shadowOpacity: l.opacity, shadowRadius: l.radius, shadowOffset: { width: 0, height: l.y } };
}
