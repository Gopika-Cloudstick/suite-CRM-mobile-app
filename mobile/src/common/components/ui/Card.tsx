import { createContext, useContext, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { AppText } from "./AppText";
import { Icon } from "./Icon";
import { Panel } from "./Pipeline";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, spacing } from "@/common/theme/tokens";

interface Props {
	title?: string;
	actions?: ReactNode;
	children?: ReactNode;
	flush?: boolean;
	/** Adds an up arrow beside the title that folds the card down to its heading, and a down arrow to open it again. */
	collapsible?: boolean;
	/** A collapsible card that starts folded. */
	collapsed?: boolean;
	style?: StyleProp<ViewStyle>;
}

// True inside a Card's panel, so rows and tiles drawn there do not add a second box of their own.
const PanelContext = createContext(false);
export const useInPanel = () => useContext(PanelContext);

// A section of a page, drawn like the dashboard: a bold heading, then the content in one white rounded panel.
// "flush" keeps a bordered group with no inner padding, for lists of tappable rows.
// The arrow at the end of a collapsible card's heading.
function Fold({ title, open, onPress }: { title: string; open: boolean; onPress: () => void }) {
	const { colors } = useTheme();
	return (
		<Pressable accessibilityRole="button" accessibilityLabel={(open ? "Collapse " : "Expand ") + title} accessibilityState={{ expanded: open }} hitSlop={8} onPress={onPress} style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 }}>
			<Icon name={open ? "up" : "down"} size={16} color={colors.text} />
		</Pressable>
	);
}

export function Card({ title, actions, children, flush, collapsible, collapsed, style }: Props) {
	const { colors } = useTheme();
	const [folded, setFolded] = useState(!!collapsed);
	const canFold = !!collapsible && !!title;
	const shown = !(canFold && folded);
	const head = (
		<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
			{actions}
			{canFold ? <Fold title={title!} open={shown} onPress={() => setFolded((f) => !f)} /> : null}
		</View>
	);
	if (flush) {
		const box = { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, ...shadow("sm") };
		return (
			<View style={[{ marginTop: spacing.s4 }, box, style]}>
				{title ? (
					<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.s3, gap: 8, paddingHorizontal: 16, paddingTop: 14 }}>
						<AppText size="lg" weight="bold" style={{ flex: 1 }}>{title}</AppText>
						{head}
					</View>
				) : null}
				<View style={{ display: shown ? "flex" : "none", overflow: "hidden", borderBottomLeftRadius: radius.lg - 1, borderBottomRightRadius: radius.lg - 1 }}>{children}</View>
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
					<AppText size="xxl" weight="bold" style={{ flex: 1 }}>{title}</AppText>
					{head}
				</View>
			) : null}
			<PanelContext.Provider value>
				<View style={{ display: shown ? "flex" : "none" }}><Panel style={inner}>{children}</Panel></View>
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
