import { View, type StyleProp, type ViewStyle } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";

interface Props {
	title?: string;
	actions?: ReactNode;
	children?: ReactNode;
	flush?: boolean;
	style?: StyleProp<ViewStyle>;
}

// A section of a page. By default it is unboxed: a small grey heading, then the content on the page itself, rows split by
// hairlines (the Pipeline / Find detail look). "flush" keeps a rounded, bordered group for lists of tappable rows.
export function Card({ title, actions, children, flush, style }: Props) {
	const { colors } = useTheme();
	const box = flush ? { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg } : null;
	return (
		<View style={[{ marginTop: flush ? spacing.s4 : 22 }, box, style]}>
			{title ? (
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: flush ? spacing.s3 : 6, gap: 8, ...(flush ? { paddingHorizontal: 16, paddingTop: 14 } : null) }}>
					<AppText size="sm" weight="medium" color="muted">{title}</AppText>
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
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.hero, padding: 18, gap: 14, marginTop: spacing.s3 }, style]}>
			{children}
		</View>
	);
}
