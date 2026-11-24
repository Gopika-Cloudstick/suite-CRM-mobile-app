import { Pressable, ScrollView, View } from "react-native";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

export type Option = [key: string, label: string, count?: number, color?: ColorName];

interface Props {
	options: Option[];
	value: string;
	onChange: (key: string) => void;
	bleed?: boolean;
}

export function ChipRow({ options, value, onChange, bleed = true }: Props) {
	const { colors } = useTheme();
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false} style={bleed ? { marginHorizontal: -spacing.screenX } : undefined} contentContainerStyle={{ gap: spacing.s2, paddingHorizontal: bleed ? spacing.screenX : 0 }}>
			{options.map(([k, l, n]) => {
				const on = value === k;
				return (
					<Pressable
						key={k}
						onPress={() => onChange(k)}
						accessibilityRole="button"
						accessibilityState={{ selected: on }}
						style={{ minHeight: 44, justifyContent: "center" }}
					>
						<View style={{ minHeight: 36, paddingHorizontal: 14, paddingRight: n !== undefined ? 8 : 14, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface, flexDirection: "row", alignItems: "center", gap: 6 }}>
							<AppText size="md" weight="semibold" style={{ color: on ? colors.onPrimary : colors.muted }}>{l}</AppText>
							{n !== undefined ? (
								<View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: on ? colors.onPrimary + "2e" : colors.tabIdle, alignItems: "center", justifyContent: "center" }}>
									<AppText size="xs" weight="bold" style={{ color: on ? colors.onPrimary : colors.text }}>{n}</AppText>
								</View>
							) : null}
						</View>
					</Pressable>
				);
			})}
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
}

export function Segmented({ options, value, onChange, pill, boxy }: SegProps) {
	const { colors } = useTheme();
	const body = options.map(([k, l, n, c]) => {
		const on = value === k;
		return (
			<Pressable
				key={k}
				onPress={() => onChange(k)}
				accessibilityRole="tab"
				accessibilityState={{ selected: on }}
				style={{ flex: boxy ? 1 : undefined, minHeight: boxy ? 52 : pill ? 40 : 38, paddingHorizontal: boxy ? 4 : 10, borderRadius: pill ? radius.pill : boxy ? radius.md : 8, alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: on ? colors.surface : "transparent", borderWidth: on ? 1 : 0, borderColor: colors.border, ...(boxy ? {} : { flexGrow: 1 }) }}
			>
				<AppText size={boxy ? "sm" : "md"} weight="semibold" color={on ? "text" : "muted"} numberOfLines={1}>{boxy || n === undefined ? l : `${l} (${n})`}</AppText>
				{boxy && n !== undefined ? <AppText weight="heavy" style={{ color: c && n ? colors[c] : colors.text }}>{n}</AppText> : null}
			</Pressable>
		);
	});
	return (
		<View style={{ backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: pill ? radius.pill : boxy ? 14 : radius.md, padding: boxy ? 4 : 3, marginBottom: spacing.s3 }}>
			{boxy ? <View style={{ flexDirection: "row", gap: 4 }}>{body}</View> : (
				<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>{body}</ScrollView>
			)}
		</View>
	);
}
