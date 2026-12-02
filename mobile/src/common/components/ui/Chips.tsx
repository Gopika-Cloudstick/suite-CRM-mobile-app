import { Pressable, ScrollView, View } from "react-native";

import { AppText } from "./AppText";
import { GradientFill } from "./Gradient";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

export type Option = [key: string, label: string, count?: number, color?: ColorName];

interface Props {
	options: Option[];
	value: string;
	onChange: (key: string) => void;
	// true: extend to the screen edges; a number: extend by that many points (to reach the edge of a padded card).
	bleed?: boolean | number;
	// Lay the chips out in wrapping lines instead of one sideways-scrolling row (for sheets and narrow panels).
	wrap?: boolean;
}

export function ChipRow({ options, value, onChange, bleed = true, wrap }: Props) {
	const { colors, gradients } = useTheme();
	const chips = options.map(([k, l, n]) => {
		const on = value === k;
		return (
			<Pressable
				key={k}
				onPress={() => onChange(k)}
				accessibilityRole="button"
				accessibilityState={{ selected: on }}
				style={{ minHeight: 44, justifyContent: "center" }}
			>
				<View style={{ minHeight: 34, paddingHorizontal: 12, paddingRight: n !== undefined ? 7 : 12, borderRadius: radius.md + 2, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface, flexDirection: "row", alignItems: "center", gap: 6, overflow: "hidden" }}>
					{on ? <GradientFill colors={gradients.primary} radius={radius.md + 2} /> : null}
					<AppText size="md" weight="semibold" style={{ color: on ? colors.onPrimary : colors.muted }}>{l}</AppText>
					{n !== undefined ? (
						<View style={{ minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: on ? colors.onPrimary + "2e" : colors.tabIdle, alignItems: "center", justifyContent: "center" }}>
							<AppText size="xs" weight="bold" style={{ color: on ? colors.onPrimary : colors.text }}>{n}</AppText>
						</View>
					) : null}
				</View>
			</Pressable>
		);
	});
	if (wrap) return <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: spacing.s2 }}>{chips}</View>;
	const edge = bleed === true ? spacing.screenX : bleed === false ? 0 : bleed;
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -edge, marginBottom: spacing.s2 }} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: edge }}>
			{chips}
		</ScrollView>
	);
}

export function ToggleChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
	return <ChipRow options={[["x", label]]} value={on ? "x" : ""} onChange={onPress} bleed={false} />;
}

interface SegProps {
	options: Option[];
	value: string;
	onChange: (key: string) => void;
	pill?: boolean;
	boxy?: boolean;
	// The selected segment is filled with the app's primary blue (like a selected chip) instead of the plain white tile.
	solid?: boolean;
}

export function Segmented({ options, value, onChange, pill, boxy, solid = true }: SegProps) {
	const { colors, gradients } = useTheme();
	const body = options.map(([k, l, n, c]) => {
		const on = value === k;
		return (
			<Pressable
				key={k}
				onPress={() => onChange(k)}
				accessibilityRole="tab"
				accessibilityState={{ selected: on }}
				style={{ flex: boxy ? 1 : undefined, minHeight: boxy ? 48 : pill ? 36 : 34, paddingHorizontal: boxy ? 4 : 10, borderRadius: pill ? radius.pill : radius.md, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: on ? (solid ? colors.primary : colors.surface) : "transparent", borderWidth: on && !solid ? 1 : 0, borderColor: colors.border, ...(boxy ? {} : { flexGrow: 1 }) }}
			>
				{on && solid ? <GradientFill colors={gradients.primary} radius={pill ? radius.pill : radius.md} /> : null}
				<AppText size={boxy ? "sm" : "md"} weight="semibold" color={on ? "text" : "muted"} numberOfLines={1} style={on && solid ? { color: colors.onPrimary } : undefined}>{boxy || n === undefined ? l : `${l} (${n})`}</AppText>
				{boxy && n !== undefined ? <AppText weight="heavy" style={{ color: on && solid ? colors.onPrimary : c && n ? colors[c] : colors.text }}>{n}</AppText> : null}
			</Pressable>
		);
	});
	return (
		<View style={{ backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: pill ? radius.pill : radius.lg, padding: boxy ? 4 : 3, marginBottom: spacing.s3 }}>
			{boxy ? <View style={{ flexDirection: "row", gap: 4 }}>{body}</View> : options.length <= 2 ? (
				// Two segments always fit, so no scroll view: a sideways scroll view would swallow swipes meant for the page pager.
				<View style={{ flexDirection: "row" }}>{body}</View>
			) : (
				<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>{body}</ScrollView>
			)}
		</View>
	);
}
