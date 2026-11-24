import { View, type StyleProp, type ViewStyle } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, spacing } from "@/common/theme/tokens";

interface Props {
	title?: string;
	actions?: ReactNode;
	children?: ReactNode;
	flush?: boolean;
	style?: StyleProp<ViewStyle>;
}

export function Card({ title, actions, children, flush, style }: Props) {
	const { colors } = useTheme();
	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: flush ? 0 : spacing.s4, marginTop: spacing.s3 }, shadow("sm"), style]}>
			{title ? (
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.s3, gap: 8 }}>
					<AppText weight="bold">{title}</AppText>
					{actions}
				</View>
			) : null}
			{children}
		</View>
	);
}

export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
	const { colors } = useTheme();
	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.hero, padding: 20, gap: 12, marginTop: spacing.s3 }, shadow("md"), style]}>
			{children}
		</View>
	);
}
