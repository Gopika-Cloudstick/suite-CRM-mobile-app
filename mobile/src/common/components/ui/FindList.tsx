import { createContext, useContext, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, TextInput, View } from "react-native";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";
import { soft, toneOf } from "@/common/theme/tones";
import { GradientFill } from "./Gradient";
import { SearchCancel } from "./SearchBox";
import { initials } from "@/common/utils/format";

// The list language of the "Find" design: rows sit in one rounded, bordered group split by hairlines,
// under a small grey group heading with a coloured status dot and a count.

const JoinedContext = createContext(false);

// Wraps one row of a joined group; first / last decide which corners are rounded and where the outer border closes.
export function JoinedItem({ first, last, children }: { first: boolean; last: boolean; children: ReactNode }) {
	const { colors } = useTheme();
	return (
		<JoinedContext.Provider value>
			<View style={[{ backgroundColor: colors.surface, borderColor: colors.border, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: 1, borderBottomWidth: last ? 1 : 0, borderTopLeftRadius: first ? radius.lg : 0, borderTopRightRadius: first ? radius.lg : 0, borderBottomLeftRadius: last ? radius.lg : 0, borderBottomRightRadius: last ? radius.lg : 0, overflow: "hidden" }, Platform.OS === "ios" ? { ...shadow("sm"), shadowOffset: { width: 0, height: 0 } } : null]}>
				{children}
			</View>
		</JoinedContext.Provider>
	);
}

export function GroupHead({ title, count, tone, first }: { title: string; count?: string | number; tone?: ColorName; first?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: first ? 4 : 24, marginBottom: 10, minHeight: 28 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
				{tone ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors[tone] }} /> : null}
				<AppText size="xxl" weight="bold">{title}</AppText>
			</View>
			{count !== undefined && count !== "" ? <View style={{ minWidth: 26, paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: "center" }}><AppText size="sm" weight="bold" style={{ color: colors.primary }}>{count}</AppText></View> : null}
		</View>
	);
}

interface RowProps {
	title: string;
	sub?: ReactNode;
	value?: ReactNode;
	valueSub?: ReactNode;
	// Leading visual: a person's initials in a circle, a colour swatch, or an icon in a bordered box.
	name?: string;
	swatch?: string;
	icon?: IconName;
	onPress?: () => void;
	last?: boolean;
	right?: ReactNode;
	// A ready-made leading element (replaces name / swatch / icon).
	lead?: ReactNode;
	// A tighter row (smaller avatar, title and padding) for long lists such as Bookings.
	compact?: boolean;
	/** How many lines the title may use before it is cut off (default 2). Rows carry no trailing arrow: the whole row is the tap target. */
	titleLines?: number;
}

export function useJoined() {
	return useContext(JoinedContext);
}

export function FindRow({ title, sub, value, valueSub, name, swatch, icon, onPress, last, right, lead: leadNode, compact, titleLines = 2 }: RowProps) {
	const { colors, dark } = useTheme();
	const joined = useContext(JoinedContext);
	const dim = compact ? 36 : 44;
	const box = { width: dim, height: dim, alignItems: "center", justifyContent: "center", backgroundColor: colors.accentSoft } as const;
	const lead = leadNode ? leadNode : swatch ? (
		<View style={{ ...box, borderRadius: 12, backgroundColor: colors.surface2 }}><View style={{ width: 20, height: 20, borderRadius: 5, backgroundColor: swatch, borderWidth: 1, borderColor: "rgba(0,0,0,0.12)" }} /></View>
	) : name ? (
		<View style={{ ...box, borderRadius: dim / 2, backgroundColor: toneOf(name, dark).bg }}><GradientFill colors={soft(toneOf(name, dark).bg, dark)} radius={dim / 2} /><AppText weight="bold" style={{ color: toneOf(name, dark).fg, fontSize: compact ? 13 : 15 }}>{initials(name)}</AppText></View>
	) : icon ? (
		<View style={{ ...box, borderRadius: 12 }}><GradientFill colors={soft(colors.accentSoft, dark)} radius={12} /><Icon name={icon} size={18} color={colors.primary} /></View>
	) : null;
	return (
		<Pressable
			onPress={onPress}
			disabled={!onPress}
			accessibilityRole={onPress ? "button" : undefined}
			style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: compact ? 10 : 12, minHeight: compact ? 54 : 68, paddingVertical: compact ? 6 : 10, paddingHorizontal: joined ? 14 : 0, borderBottomWidth: joined || last ? 0 : 1, borderBottomColor: colors.border, backgroundColor: pressed ? colors.surface2 : "transparent" })}
		>
			{lead}
			<View style={{ flex: 1, minWidth: 0, gap: compact ? 0 : 2 }}>
				<AppText size={compact ? "base" : "lg"} weight="semibold" numberOfLines={titleLines}>{title}</AppText>
				{sub ? (typeof sub === "string" ? <AppText size="sm" color="muted" numberOfLines={1}>{sub}</AppText> : sub) : null}
			</View>
			{value !== undefined || valueSub ? (
				<View style={{ alignItems: "flex-end", gap: 2, minWidth: 84, maxWidth: "42%", flexShrink: 0 }}>
					{value !== undefined ? (typeof value === "string" ? <AppText weight="semibold" numberOfLines={1} mono>{value}</AppText> : value) : null}
					{valueSub ? (typeof valueSub === "string" ? <AppText size="sm" color="muted" numberOfLines={1}>{valueSub}</AppText> : valueSub) : null}
				</View>
			) : null}
			{right}
		</Pressable>
	);
}

// A search field with a "Filter" button beside it (a dot on the button shows that a filter is on).
export function SearchFilter({ value, onChange, placeholder, onFilter, active, trailing }: { value: string; onChange: (v: string) => void; placeholder: string; onFilter?: () => void; active?: boolean; trailing?: ReactNode }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
			<View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadow("sm") }}>
				<Icon name="search" size={16} color={colors.muted} />
				<TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted} numberOfLines={1} multiline={false} allowFontScaling={false} autoCorrect={false} returnKeyType="search" style={{ flex: 1, minWidth: 0, minHeight: 42, paddingVertical: 0, color: colors.text, fontSize: 13, textAlignVertical: "center" }} />
					<SearchCancel value={value} onClear={() => { onChange(""); Keyboard.dismiss(); }} />
			</View>
			{onFilter ? (
				<Pressable onPress={onFilter} accessibilityRole="button" accessibilityLabel="Filter" style={{ minHeight: 46, paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center", gap: 5, ...shadow("sm") }}>
					<Icon name="filter" size={16} color={colors.text} />
					<AppText size="base" weight="medium">Filter</AppText>
					{active ? <View style={{ position: "absolute", top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface }} /> : null}
				</Pressable>
			) : null}
			{trailing}
		</View>
	);
}

// Bordered strip of 2-3 headline numbers (Pipeline design).
export { StatStrip } from "./Pipeline";
