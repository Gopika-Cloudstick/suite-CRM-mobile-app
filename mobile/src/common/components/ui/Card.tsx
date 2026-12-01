import { createContext, useContext, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "./AppText";
import { Panel } from "./Pipeline";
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

// True inside a Card's panel, so rows and tiles drawn there do not add a second box of their own.
const PanelContext = createContext(false);
export const useInPanel = () => useContext(PanelContext);

// A section of a page, drawn like the dashboard: a bold heading, then the content in one white rounded panel.
// "flush" keeps a bordered group with no inner padding, for lists of tappable rows.
export function Card({ title, actions, children, flush, style }: Props) {
	const { colors } = useTheme();
	if (flush) {
		const box = { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, ...shadow("sm") };
		return (
			<View style={[{ marginTop: spacing.s4 }, box, style]}>
				{title ? (
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.s3, gap: 8, paddingHorizontal: 16, paddingTop: 14 }}>
						<AppText size="lg" weight="bold">{title}</AppText>
						{actions}
					</View>
				) : null}
				<View style={{ overflow: "hidden", borderBottomLeftRadius: radius.lg - 1, borderBottomRightRadius: radius.lg - 1 }}>{children}</View>
			</View>
		);
	}
	// Margins belong to the whole section (heading and panel); everything else styles the panel.
	const { margin, marginTop, marginBottom, marginHorizontal, marginVertical, marginLeft, marginRight, ...inner } = (StyleSheet.flatten(style) ?? {}) as ViewStyle;
	const outer: ViewStyle = { margin, marginBottom, marginHorizontal, marginVertical, marginLeft, marginRight, marginTop: marginTop ?? 24 };
	return (
		<View style={outer}>
			{title ? (
				<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, minHeight: 32, gap: 8 }}>
					<AppText size="xxl" weight="bold">{title}</AppText>
					{actions}
				</View>
			) : null}
			<PanelContext.Provider value>
				<Panel style={inner}>{children}</Panel>
			</PanelContext.Provider>
		</View>
	);
}

export function Hero({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
	const { colors } = useTheme();
	return (
		<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.hero, padding: 18, gap: 14, marginTop: spacing.s3 }, shadow("md"), style]}>
			{children}
		</View>
	);
}
