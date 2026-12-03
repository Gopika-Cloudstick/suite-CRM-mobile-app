import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { AppText } from "./AppText";
import { GradientFill } from "./Gradient";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes } from "@/common/theme/tokens";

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
	/** Full input height (44pt) instead of the slimmer button height, for a button that sits in a row with inputs. */
	control?: boolean;
	accessibilityLabel?: string;
}

export function Button({ label, onPress, variant = "solid", size = "md", icon, trailing, disabled, loading, block, flex, square, control, accessibilityLabel }: Props) {
	const { colors, gradients } = useTheme();
	const map = {
		solid: { bg: colors.primary, fg: colors.onPrimary, border: "transparent" },
		ghost: { bg: colors.surface, fg: colors.text, border: colors.border },
		danger: { bg: colors.surface, fg: colors.danger, border: colors.danger },
		tonal: { bg: colors.accentSoft, fg: colors.primary, border: "transparent" }
	}[variant];
	// Labelled buttons are slimmer than the 44pt inputs; hitSlop keeps the touch target at 44. Square icon buttons sit beside inputs, so they match the input height.
	const h = square || control ? sizes.control : size === "sm" ? sizes.buttonSm : sizes.button;
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel ?? label}
			accessibilityState={{ disabled: !!disabled }}
			disabled={disabled || loading || !onPress}
			onPress={onPress}
			hitSlop={square ? 0 : size === "sm" ? 6 : 2}
			style={({ pressed }) => [
				styles.base,
				{ minHeight: h, backgroundColor: map.bg, borderColor: map.border, borderWidth: variant === "solid" ? 0 : 1, overflow: "hidden", opacity: disabled ? 0.4 : pressed ? 0.85 : 1 },
				square ? { width: sizes.control, paddingHorizontal: 0 } : { paddingHorizontal: size === "sm" ? 12 : 14 },
				block && { alignSelf: "stretch" },
				flex !== undefined && { flex }
			]}
		>
			{variant === "solid" ? <GradientFill colors={gradients.primary} radius={radius.lg} /> : null}
			{loading ? <ActivityIndicator color={map.fg} /> : (
				<View style={styles.row}>
					{icon ? <Icon name={icon} size={size === "sm" ? 13 : 15} color={map.fg} /> : null}
					{label ? <AppText size={size === "sm" ? "sm" : "md"} weight="semibold" style={{ color: map.fg }} numberOfLines={1}>{label}</AppText> : null}
					{trailing ? <Icon name={trailing} size={size === "sm" ? 13 : 15} color={map.fg} /> : null}
				</View>
			)}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	base: { borderRadius: radius.lg, borderWidth: 1, alignItems: "center", justifyContent: "center" },
	row: { flexDirection: "row", alignItems: "center", gap: 6 }
});
