import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";
import { initials } from "@/common/utils/format";

// Small grey group label with an optional count on the right.
export function Label({ title, right }: { title: string; right?: ReactNode }) {
	return (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 10, minHeight: 32 }}>
			<AppText size="xxl" weight="bold">{title}</AppText>
			{typeof right === "string" || typeof right === "number" ? <AppText size="sm" color="muted">{right}</AppText> : right}
		</View>
	);
}

// Dashboard section heading: a bold title with an optional action on the right ("View All").
export function SectionHead({ title, right }: { title: string; right?: ReactNode }) {
	return (
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 10, minHeight: 32 }}>
			<AppText size="xxl" weight="bold">{title}</AppText>
			{typeof right === "string" || typeof right === "number" ? <AppText size="sm" color="muted">{right}</AppText> : right}
		</View>
	);
}

// A filled round badge with a white icon, in one of the status colours.
function Badge({ icon, color, size = 28 }: { icon: IconName; color: string; size?: number }) {
	return (
		<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color + "1a", alignItems: "center", justifyContent: "center" }}>
			<Icon name={icon} size={Math.round(size * 0.55)} color={color} />
		</View>
	);
}

const STAGE_ICONS: IconName[] = ["calendar", "check", "clock", "alert"];
const MOTIF = [0.3, 0.45, 0.6, 0.8, 1];

interface Stage {
	label: string;
	n: number;
	color: ColorName;
	icon?: IconName;
	onPress?: () => void;
}

// The pipeline: a headline card (total, one bar split into stages, a small rising-bars motif) and, under it, one card
// with a count per stage. Tapping a bar segment or a stage opens that stage's own page.
export function Funnel({ title = "Pipeline", total, stages, onTotal }: { title?: string; total: string; stages: Stage[]; onTotal?: () => void }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 12 }}>
			<View style={[{ borderRadius: radius.hero, padding: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: "hidden" }, shadow("sm")]}>
				<View pointerEvents="none" style={{ position: "absolute", right: 22, top: 16, flexDirection: "row", alignItems: "flex-end", gap: 5 }}>
					{MOTIF.map((h, i) => <View key={i} style={{ width: 12, height: 14 + h * 44, borderRadius: 4, backgroundColor: colors.primary, opacity: 0.1 + h * 0.25 }} />)}
				</View>
				<AppText size="md" weight="semibold" color="muted">{title}</AppText>
				<Pressable onPress={onTotal} disabled={!onTotal} accessibilityRole="button" accessibilityLabel={title + ", " + total} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2, marginBottom: 16, alignSelf: "flex-start" }}>
					<AppText size="hero" weight="heavy" style={{ lineHeight: 36 }}>{total}</AppText>
					{onTotal ? <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}><Icon name="chevron" size={16} color={colors.onPrimary} /></View> : null}
				</Pressable>
				<View style={{ flexDirection: "row", gap: 3, height: 10, borderRadius: 5, overflow: "hidden" }}>
					{stages.map((s, i) => (
						<Pressable key={s.label} onPress={s.onPress} disabled={!s.onPress} accessibilityRole="button" accessibilityLabel={`${s.label}, ${s.n}`} hitSlop={{ top: 12, bottom: 12 }} style={{ flex: Math.max(s.n, 0.4), borderRadius: 5, backgroundColor: s.color === "danger" ? colors.danger : colors.primary, opacity: s.n ? (s.color === "danger" ? 1 : 1 - i * 0.25) : 0.2 }} />
					))}
				</View>
			</View>
			<View style={[{ flexDirection: "row", borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingVertical: 14 }, shadow("sm")]}>
				{stages.map((s, i) => (
					<Pressable key={s.label} onPress={s.onPress} disabled={!s.onPress} accessibilityRole="button" accessibilityLabel={`${s.label}, ${s.n}`} style={({ pressed }) => ({ flex: 1, minWidth: 0, alignItems: "center", gap: 6, opacity: pressed ? 0.6 : 1, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.border })}>
						<View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
							<Badge icon={s.icon ?? STAGE_ICONS[i % STAGE_ICONS.length]} color={s.color === "danger" && s.n > 0 ? colors.danger : colors.primary} />
							<AppText size="xl" weight="bold">{s.n}</AppText>
						</View>
						<AppText size="sm" color="muted" numberOfLines={1}>{s.label}</AppText>
					</Pressable>
				))}
			</View>
		</View>
	);
}

interface Tile {
	label: string;
	value: string | number;
	icon: IconName;
	/** Text shown in the badge instead of the icon (for example the rupee sign). */
	badge?: string;
	color: ColorName;
	onPress?: () => void;
}

// Three tinted tiles, each with a round badge, one big number, a label and (when tappable) a round chevron.
export function StatTiles({ items }: { items: Tile[] }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", gap: 10 }}>
			{items.map((it) => (
				<Pressable key={it.label} disabled={!it.onPress} onPress={it.onPress} accessibilityRole="button" accessibilityLabel={`${it.label}, ${it.value}`} style={({ pressed }) => [{ flex: 1, minWidth: 0, borderRadius: radius.lg, padding: 12, gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }, shadow("sm")]}>
					<View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
						{it.badge ? <AppText size="lg" weight="bold" style={{ color: colors.primary }}>{it.badge}</AppText> : <Icon name={it.icon} size={17} color={colors.primary} />}
					</View>
					<View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 4 }}>
						<View style={{ flex: 1, minWidth: 0 }}>
							<AppText size="xl" weight="heavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{it.value}</AppText>
							<AppText size="sm" color="muted" numberOfLines={1}>{it.label}</AppText>
						</View>
						{it.onPress ? <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" }}><Icon name="chevron" size={13} color={colors.muted} /></View> : null}
					</View>
				</Pressable>
			))}
		</View>
	);
}

// Bordered strip of 2-3 numbers.
export function StatStrip({ items }: { items: { label: string; value: string | number; color?: ColorName; onPress?: () => void }[] }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg }}>
			{items.map((it, i) => (
				<Pressable key={it.label} disabled={!it.onPress} onPress={it.onPress} accessibilityRole="button" style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 14, gap: 2, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.border }}>
					<AppText size="xl" weight="semibold" numberOfLines={1} style={it.color ? { color: colors[it.color] } : undefined}>{it.value}</AppText>
					<AppText size="sm" color="muted" numberOfLines={1}>{it.label}</AppText>
				</Pressable>
			))}
		</View>
	);
}

// A list row: a coloured initials avatar, the name, one grey line, and a coloured date pill on the right.
export function TaskRow({ title, sub, value, color = "muted", onPress, last }: { title: string; sub?: string; value?: string; color?: ColorName; onPress?: () => void; last?: boolean }) {
	const { colors } = useTheme();
	const late = color === "danger";
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
			<View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: late ? colors.danger + "1a" : colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
				<AppText weight="bold" style={{ color: late ? colors.danger : colors.primary, fontSize: 15 }}>{initials(title).toUpperCase() || "?"}</AppText>
			</View>
			<View style={{ flex: 1, minWidth: 0 }}>
				<AppText size="lg" weight="semibold" numberOfLines={1}>{title}</AppText>
				{sub ? <AppText size="sm" color="muted" numberOfLines={1}>{sub}</AppText> : null}
			</View>
			{value ? (
				<View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: late ? colors.danger + "1a" : colors.surface2 }}>
					<AppText size="md" weight="semibold" numberOfLines={1} style={{ color: late ? colors.danger : colors.text }}>{value}</AppText>
				</View>
			) : null}
		</Pressable>
	);
}

// A white rounded card for a dashboard block.
export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
	const { colors } = useTheme();
	return <View style={[{ borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 16 }, shadow("sm"), style]}>{children}</View>;
}
