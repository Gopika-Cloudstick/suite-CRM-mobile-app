import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, spacing } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

interface ListItemProps {
	title: string;
	subtitle?: string;
	lines?: string[];
	right?: ReactNode;
	avatar?: string;
	leading?: ReactNode;
	onPress?: () => void;
}

export function ListItem({ title, subtitle, lines, right, avatar, leading, onPress }: ListItemProps) {
	const { colors } = useTheme();
	const inner = (
		<View style={[{ flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingVertical: spacing.s3, paddingHorizontal: spacing.s4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, minHeight: 72 }, shadow("sm")]}>
			{avatar ? <Avatar name={avatar} /> : null}
			{leading}
			<View style={{ flex: 1, minWidth: 0 }}>
				<AppText weight="bold" numberOfLines={1}>{title}</AppText>
				{subtitle ? <AppText size="sm" color="muted" numberOfLines={1}>{subtitle}</AppText> : null}
				{lines?.map((l) => <AppText key={l} size="sm" color="muted" numberOfLines={1}>{l}</AppText>)}
			</View>
			{right ? <View style={{ alignItems: "flex-end", gap: 4 }}>{right}</View> : null}
		</View>
	);
	return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{inner}</Pressable> : inner;
}

interface KpiProps {
	label: string;
	value: string | number;
	hint?: string;
	color?: ColorName;
	onPress?: () => void;
	fixedWidth?: boolean;
	// Plain white by default; pass tint for the app navy (header / active-tab colour).
	tint?: boolean;
}

// Lighter versions of the status colours, readable on navy.
const ON_NAVY: Partial<Record<ColorName, string>> = { success: "#5fd3a0", warning: "#f0b955", danger: "#ff8f80", info: "#8ec0f5", statusOverdue: "#ff8f80" };

export function Kpi({ label, value, hint, color, onPress, fixedWidth, tint = false }: KpiProps) {
	const { colors } = useTheme();
	const NAVY = "#1c2541";
	const valueColor = tint ? (color ? ON_NAVY[color] ?? "#ffffff" : "#ffffff") : color ? colors[color] : colors.text;
	const soft = tint ? "rgba(255,255,255,0.72)" : undefined;
	const body = (
		<View style={{ backgroundColor: tint ? NAVY : colors.surface, borderWidth: 1, borderColor: tint ? "#2f3b66" : colors.border, borderRadius: radius.lg, paddingVertical: spacing.s3, paddingHorizontal: spacing.s4, minWidth: fixedWidth ? 120 : undefined, flexGrow: 1 }}>
			<AppText size="sm" weight="semibold" color="muted" style={soft ? { color: soft } : undefined}>{label}</AppText>
			<AppText size={String(value).length > 12 ? "xl" : "xxl"} weight="heavy" numberOfLines={2} style={{ marginTop: 4, color: valueColor }}>{String(value)}</AppText>
			{hint ? <AppText size="xs" color="muted" style={[{ marginTop: 2 }, soft ? { color: soft } : null]}>{hint}</AppText> : null}
		</View>
	);
	return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: fixedWidth ? undefined : 1 }}>{body}</Pressable> : <View style={{ flex: fixedWidth ? undefined : 1 }}>{body}</View>;
}

export function KpiGrid({ children }: { children: ReactNode }) {
	return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.s3 }}>{children}</View>;
}

export function Half({ children }: { children: ReactNode }) {
	return <View style={{ width: "48%", flexGrow: 1 }}>{children}</View>;
}

export function Row({ children, gap = spacing.s3, between, wrap }: { children: ReactNode; gap?: number; between?: boolean; wrap?: boolean }) {
	return <View style={{ flexDirection: "row", alignItems: "center", gap, justifyContent: between ? "space-between" : undefined, flexWrap: wrap ? "wrap" : undefined }}>{children}</View>;
}

export function Stack({ children, gap = spacing.s3 }: { children: ReactNode; gap?: number }) {
	return <View style={{ gap }}>{children}</View>;
}

export function PickRow({ title, subtitle, right, on, onPress, leading }: { title: string; subtitle?: string; right?: ReactNode; on?: boolean; onPress: () => void; leading?: ReactNode }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingVertical: 6, paddingHorizontal: spacing.s3, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: radius.md }}>
			{leading}
			<View style={{ flex: 1 }}>
				<AppText weight="bold">{title}</AppText>
				{subtitle ? <AppText size="sm" color="muted">{subtitle}</AppText> : null}
			</View>
			{right}
			{on ? <Icon name="check" size={16} color={colors.primary} /> : null}
		</Pressable>
	);
}

export function Swatch({ hex, size = 44 }: { hex: string; size?: number }) {
	const { colors } = useTheme();
	return (
		<View style={{ width: size, height: size, borderRadius: size > 50 ? 16 : 12, backgroundColor: hex, alignItems: "center", justifyContent: "center" }}>
			<Icon name="shirt" size={size > 50 ? 28 : 16} color={colors.white} />
		</View>
	);
}

export function Flex({ children }: { children: ReactNode }) {
	return <View style={{ flex: 1 }}>{children}</View>;
}
