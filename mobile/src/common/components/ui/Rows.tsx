import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { FindRow, JoinedItem, useJoined } from "./FindList";
import { Icon } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";

import { shadow } from "@/common/theme/shadows";
import { radius, spacing } from "@/common/theme/tokens";
import { useInPanel } from "./Card";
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
	const joined = useJoined();
	const inPanel = useInPanel();
	const all = [subtitle, ...(lines ?? [])].filter(Boolean) as string[];
	const row = (
		<FindRow
			title={title}
			name={avatar}
			lead={leading}
			sub={all.length ? <View style={{ gap: 2 }}>{all.map((l) => <AppText key={l} size="sm" color="muted" numberOfLines={1}>{l}</AppText>)}</View> : undefined}
			value={right ? <View style={{ alignItems: "flex-end", gap: 4 }}>{right}</View> : undefined}
			onPress={onPress}
		/>
	);
	// Outside a joined list a row is its own rounded, bordered block.
	return joined || inPanel ? row : <JoinedItem first last>{row}</JoinedItem>;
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
	// A smaller card for dense pages: tighter padding, a smaller number and no hint line.
	compact?: boolean;
}

// Lighter versions of the status colours, readable on navy.
const ON_NAVY: Partial<Record<ColorName, string>> = { success: "#5fd3a0", warning: "#f0b955", danger: "#ff8f80", info: "#8ec0f5", statusOverdue: "#ff8f80" };

export function Kpi({ label, value, hint, color, onPress, fixedWidth, tint = false, compact = false }: KpiProps) {
	const { colors } = useTheme();
	const inPanel = useInPanel();
	const NAVY = "#0a0a45";
	const valueColor = tint ? (color ? ON_NAVY[color] ?? "#ffffff" : "#ffffff") : color ? colors[color] : colors.text;
	const soft = tint ? "rgba(255,255,255,0.72)" : undefined;
	const body = (
		<View style={[{ backgroundColor: tint ? NAVY : inPanel ? colors.surface2 : colors.surface, borderWidth: 1, borderColor: tint ? "#2a3b66" : colors.border, borderRadius: radius.lg, paddingVertical: compact ? spacing.s2 : spacing.s3, paddingHorizontal: compact ? spacing.s3 : spacing.s4, minHeight: compact ? 0 : 84, justifyContent: "center", minWidth: fixedWidth ? 120 : undefined, flexGrow: 1 }, tint || inPanel ? null : shadow("sm")]}>
			<AppText size={compact || String(value).length > 12 ? "lg" : "xl"} weight="heavy" numberOfLines={compact ? 1 : 2} style={{ color: valueColor }}>{String(value)}</AppText>
			<AppText size="sm" color="muted" style={[{ marginTop: 2 }, soft ? { color: soft } : null]}>{label}</AppText>
			{hint ? <AppText size="xs" color="muted" style={[{ marginTop: 2 }, soft ? { color: soft } : null]}>{hint}</AppText> : null}
		</View>
	);
	return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: fixedWidth ? undefined : 1 }}>{body}</Pressable> : <View style={{ flex: fixedWidth ? undefined : 1 }}>{body}</View>;
}

export function KpiGrid({ children }: { children: ReactNode }) {
	return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.s3 }}>{children}</View>;
}

export function Third({ children }: { children: ReactNode }) {
	return <View style={{ width: "31%", flexGrow: 1, flexDirection: "row" }}>{children}</View>;
}

export function Half({ children }: { children: ReactNode }) {
	return <View style={{ width: "48%", flexGrow: 1, flexDirection: "row" }}>{children}</View>;
}

export function Row({ children, gap = spacing.s3, between, wrap, top }: { children: ReactNode; gap?: number; between?: boolean; wrap?: boolean; top?: boolean }) {
	return <View style={{ flexDirection: "row", alignItems: top ? "flex-start" : "center", gap, justifyContent: between ? "space-between" : undefined, flexWrap: wrap ? "wrap" : undefined }}>{children}</View>;
}

export function Stack({ children, gap = spacing.s3 }: { children: ReactNode; gap?: number }) {
	return <View style={{ gap }}>{children}</View>;
}

/** `warn` marks a row that cannot be chosen: it is dimmed and the reason shows under it. Pressing it still calls onPress, so the caller can explain. */
export function PickRow({ title, subtitle, right, on, onPress, leading, warn }: { title: string; subtitle?: string; right?: ReactNode; on?: boolean; onPress: () => void; leading?: ReactNode; warn?: string }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingVertical: 6, paddingHorizontal: spacing.s3, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.accentSoft : "transparent", borderRadius: radius.md, opacity: warn ? 0.7 : 1 }}>
			{leading}
			<View style={{ flex: 1 }}>
				<AppText weight="semibold">{title}</AppText>
				{subtitle ? <AppText size="sm" color="muted">{subtitle}</AppText> : null}
				{warn ? <AppText size="sm" weight="semibold" color="danger">{warn}</AppText> : null}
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
			<Icon name="shirt" size={size > 50 ? 24 : 14} color={colors.white} />
		</View>
	);
}

export function Flex({ children }: { children: ReactNode }) {
	return <View style={{ flex: 1 }}>{children}</View>;
}
