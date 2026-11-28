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
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: flush ? 0 : 18, marginTop: spacing.s4 }, shadow("sm"), style]}>
			{title ? (
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.s4, gap: 8, ...(flush ? { paddingHorizontal: 18, paddingTop: 18 } : null) }}>
					<AppText weight="bold">{title}</AppText>
					{actions}
				</View>
			) : null}
			{flush ? <View style={{ overflow: "hidden", borderBottomLeftRadius: radius.lg - 1, borderBottomRightRadius: radius.lg - 1 }}>{children}</View> : children}
		</View>
	);
}

export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
	const { colors } = useTheme();
	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.hero, padding: 22, gap: 16, marginTop: spacing.s3 }, shadow("md"), style]}>
			{children}
		</View>
	);
}
