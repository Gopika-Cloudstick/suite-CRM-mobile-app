import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";

interface Props {
	label?: string;
	onPress?: () => void;
	variant?: "solid" | "ghost" | "danger" | "tonal";
	size?: "md" | "sm";
	icon?: IconName;
	trailing?: IconName;
	disabled?: boolean;
	loading?: boolean;
	block?: boolean;
	flex?: number;
	square?: boolean;
	accessibilityLabel?: string;
}

export function Button({ label, onPress, variant = "solid", size = "md", icon, trailing, disabled, loading, block, flex, square, accessibilityLabel }: Props) {
	const { colors } = useTheme();
	const map = {
		solid: { bg: colors.primary, fg: colors.onPrimary, border: "transparent" },
		ghost: { bg: colors.surface, fg: colors.text, border: colors.border },
		danger: { bg: colors.surface, fg: colors.danger, border: colors.danger },
		tonal: { bg: colors.success + "1f", fg: colors.success, border: "transparent" }
	}[variant];
	const h = size === "sm" ? 36 : sizes.control;
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel ?? label}
			accessibilityState={{ disabled: !!disabled }}
			disabled={disabled || loading || !onPress}
			onPress={onPress}
			hitSlop={size === "sm" ? 4 : 0}
			style={({ pressed }) => [
				styles.base,
				{ minHeight: h, backgroundColor: map.bg, borderColor: map.border, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
				square ? { width: sizes.control, paddingHorizontal: 0 } : { paddingHorizontal: size === "sm" ? 12 : spacing.s4 },
				block && { alignSelf: "stretch" },
				flex !== undefined && { flex }
			]}
		>
			{loading ? <ActivityIndicator color={map.fg} /> : (
				<View style={styles.row}>
					{icon ? <Icon name={icon} size={16} color={map.fg} /> : null}
					{label ? <AppText size={size === "sm" ? "md" : "base"} weight="semibold" style={{ color: map.fg }} numberOfLines={1}>{label}</AppText> : null}
					{trailing ? <Icon name={trailing} size={16} color={map.fg} /> : null}
				</View>
			)}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	base: { borderRadius: radius.md, borderWidth: 1, alignItems: "center", justifyContent: "center" },
	row: { flexDirection: "row", alignItems: "center", gap: 6 }
});
