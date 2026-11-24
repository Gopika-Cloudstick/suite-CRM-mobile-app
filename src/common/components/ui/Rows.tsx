import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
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
		<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s3, paddingVertical: spacing.s3, paddingHorizontal: spacing.s4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, minHeight: 60 }}>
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
}

export function Kpi({ label, value, hint, color, onPress, fixedWidth }: KpiProps) {
	const { colors } = useTheme();
	const body = (
		<View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingVertical: spacing.s3, paddingHorizontal: spacing.s4, minWidth: fixedWidth ? 120 : undefined }}>
			<AppText size="sm" weight="semibold" color="muted">{label}</AppText>
			<AppText size="xxl" weight="heavy" style={{ marginTop: 4, color: color ? colors[color] : colors.text }}>{String(value)}</AppText>
			{hint ? <AppText size="xs" color="muted" style={{ marginTop: 2 }}>{hint}</AppText> : null}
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
