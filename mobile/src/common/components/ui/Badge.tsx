import { StyleSheet, View } from "react-native";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, type ColorName } from "@/common/theme/tokens";
import { statusOf } from "@/common/utils/status";

interface PillProps {
	label: string;
	color: ColorName;
}

export function Pill({ label, color }: PillProps) {
	const { colors } = useTheme();
	return (
		<View style={[styles.pill, { backgroundColor: colors[color] + "24" }]}>
			<AppText size="xs" weight="bold" style={{ color: colors[color] }}>{label}</AppText>
		</View>
	);
}

export function Badge({ status, label }: { status: string; label?: string }) {
	const [text, color] = statusOf(status);
	return <Pill label={label ?? text} color={color} />;
}

const styles = StyleSheet.create({
	pill: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.pill, alignSelf: "flex-start", maxWidth: "100%" }
});
