import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Icon } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

// Small grey group label with an optional count on the right.
export function Label({ title, right }: { title: string; right?: ReactNode }) {
	return (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 22, marginBottom: 8 }}>
			<AppText size="sm" weight="medium" color="muted">{title}</AppText>
			{typeof right === "string" || typeof right === "number" ? <AppText size="sm" color="muted">{right}</AppText> : right}
		</View>
	);
}

// One bar split into stages, with a count and name under each.
export function Funnel({ stages, onPress }: { stages: { label: string; n: number; color: ColorName }[]; onPress?: () => void }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button">
			<View style={{ flexDirection: "row", gap: 2, height: 6 }}>
				{stages.map((s) => <View key={s.label} style={{ flex: Math.max(s.n, 0.5), borderRadius: 3, backgroundColor: colors[s.color] }} />)}
			</View>
			<View style={{ flexDirection: "row", marginTop: 12 }}>
				{stages.map((s) => (
					<View key={s.label} style={{ flex: 1 }}>
						<AppText size="xl" weight="semibold">{s.n}</AppText>
						<AppText size="sm" color="muted">{s.label}</AppText>
					</View>
				))}
			</View>
		</Pressable>
	);
}

// Bordered strip of 2-3 numbers.
export function StatStrip({ items }: { items: { label: string; value: string | number; color?: ColorName; onPress?: () => void }[] }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
			{items.map((it, i) => (
				<Pressable key={it.label} disabled={!it.onPress} onPress={it.onPress} accessibilityRole="button" style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 14, gap: 2, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.border }}>
					<AppText size="xl" weight="semibold" numberOfLines={1} style={it.color ? { color: colors[it.color] } : undefined}>{it.value}</AppText>
					<AppText size="sm" color="muted" numberOfLines={1}>{it.label}</AppText>
				</Pressable>
			))}
		</View>
	);
}

// A hairline list row: status dot, title, one grey line, optional value, chevron.
export function TaskRow({ title, sub, value, color = "muted", onPress, last }: { title: string; sub?: string; value?: string; color?: ColorName; onPress?: () => void; last?: boolean }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
			<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors[color] }} />
			<View style={{ flex: 1, minWidth: 0 }}>
				<AppText weight="medium" numberOfLines={1}>{title}</AppText>
				{sub ? <AppText size="sm" color="muted" numberOfLines={1}>{sub}</AppText> : null}
			</View>
			{value ? <AppText size="sm" weight="medium" numberOfLines={1} style={{ color: colors[color] }}>{value}</AppText> : null}
			<Icon name="chevron" size={16} color={colors.border} />
		</Pressable>
	);
}
