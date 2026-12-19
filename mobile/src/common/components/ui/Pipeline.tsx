import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useState, type ReactNode } from "react";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";
import { soft, toneOf } from "@/common/theme/tones";
import { GradientFill } from "./Gradient";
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

const STAGE_ICONS: IconName[] = ["calendar", "check", "clock", "alert"];
const MOTIF = [0.3, 0.45, 0.6, 0.8, 1];
const HERO_TOP = "#1c1c86";
const HERO_BOTTOM = "#05052b";
const SOFT_RED = "#fecaca";

interface Stage {
	label: string;
	n: number;
	color: ColorName;
	icon?: IconName;
	onPress?: () => void;
}

// The pipeline: one dark-blue hero card. Headline total with a rising-bars motif, one bar split into stages,
// and a translucent strip with a count per stage. Tapping a bar segment or a stage opens the page for that stage.
export function Funnel({ title = "Pipeline", total, stages, onTotal }: { title?: string; total: string; stages: Stage[]; onTotal?: () => void }) {
	const [box, setBox] = useState({ w: 0, h: 0 });
	return (
		<View style={[{ borderRadius: radius.hero, backgroundColor: HERO_TOP }, shadow("sm")]}>
			<View onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ borderRadius: radius.hero, overflow: "hidden", padding: 18 }}>
			{box.w > 0 ? (
				<Svg pointerEvents="none" width={box.w} height={box.h} style={{ position: "absolute", left: 0, top: 0 }}>
					<Defs>
						<LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
							<Stop offset="0" stopColor={HERO_TOP} />
							<Stop offset="1" stopColor={HERO_BOTTOM} />
						</LinearGradient>
					</Defs>
					<Rect x="0" y="0" width={box.w} height={box.h} fill="url(#hero)" />
					<Circle cx={box.w * 0.88} cy={-box.h * 0.06} r={110} fill="#ffffff" fillOpacity={0.07} />
					<Circle cx={box.w * 1.02} cy={box.h * 0.38} r={70} fill="#ffffff" fillOpacity={0.05} />
				</Svg>
			) : null}
			<View pointerEvents="none" style={{ position: "absolute", right: 22, top: 18, flexDirection: "row", alignItems: "flex-end", gap: 5 }}>
				{MOTIF.map((h, i) => <View key={i} style={{ width: 11, height: 14 + h * 40, borderRadius: 4, backgroundColor: "#ffffff", opacity: 0.12 + h * 0.3 }} />)}
			</View>
			<AppText size="md" weight="semibold" style={{ color: "rgba(255,255,255,0.72)" }}>{title}</AppText>
			<Pressable onPress={onTotal} disabled={!onTotal} accessibilityRole="button" accessibilityLabel={title + ", " + total} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2, marginBottom: 18, alignSelf: "flex-start" }}>
				<AppText size="hero" weight="heavy" style={{ lineHeight: 36, color: "#ffffff" }}>{total}</AppText>
				{onTotal ? <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}><Icon name="chevron" size={16} color={HERO_TOP} /></View> : null}
			</Pressable>
			<View style={{ flexDirection: "row", gap: 3, height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.16)" }}>
				{stages.map((s, i) => (
					<Pressable key={s.label} onPress={s.onPress} disabled={!s.onPress} accessibilityRole="button" accessibilityLabel={`${s.label}, ${s.n}`} hitSlop={{ top: 12, bottom: 12 }} style={{ flex: Math.max(s.n, 0.4), borderRadius: 4, backgroundColor: s.color === "danger" ? SOFT_RED : "#ffffff", opacity: s.n ? (s.color === "danger" ? 1 : 1 - i * 0.22) : 0.15 }} />
				))}
			</View>
			<View style={{ flexDirection: "row", marginTop: 16, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}>
				{stages.map((s, i) => {
					const hot = s.color === "danger" && s.n > 0;
					return (
						<Pressable key={s.label} onPress={s.onPress} disabled={!s.onPress} accessibilityRole="button" accessibilityLabel={`${s.label}, ${s.n}`} style={({ pressed }) => ({ flex: 1, minWidth: 0, alignItems: "center", gap: 6, opacity: pressed ? 0.6 : 1, borderLeftWidth: i ? 1 : 0, borderLeftColor: "rgba(255,255,255,0.16)" })}>
							<View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: hot ? "rgba(248,113,113,0.32)" : "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" }}>
								<Icon name={s.icon ?? STAGE_ICONS[i % STAGE_ICONS.length]} size={15} color={hot ? SOFT_RED : "#ffffff"} />
							</View>
							<AppText size="xl" weight="heavy" style={{ color: hot ? SOFT_RED : "#ffffff" }}>{s.n}</AppText>
							<AppText size="sm" numberOfLines={1} style={{ color: "rgba(255,255,255,0.72)" }}>{s.label}</AppText>
						</Pressable>
					);
				})}
			</View>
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
	/** The tile is the one currently applied as a filter: it gets a tinted background and border. */
	active?: boolean;
	/** A small line under the label, such as a count ("2 invoices"). */
	hint?: string;
}

// Stat tiles with a solid icon square, one big number and a label. Two tiles sit sideways (icon, text, arrow) so they stay slim;
// three or more stack the icon over the text to fit the width.
export function StatTiles({ items }: { items: Tile[] }) {
	const { colors, dark } = useTheme();
	const wide = items.length < 3;
	return (
		<View style={{ flexDirection: "row", gap: 10 }}>
			{items.map((it) => {
				const tone = toneOf(it.label, dark);
				const icon = (
					<View style={{ width: wide ? 44 : 36, height: wide ? 44 : 36, borderRadius: 12, backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }}>
						<GradientFill colors={soft(tone.bg, dark)} radius={12} />
						{it.badge ? <AppText size="lg" weight="bold" style={{ color: tone.fg }}>{it.badge}</AppText> : <Icon name={it.icon} size={wide ? 21 : 18} color={tone.fg} />}
					</View>
				);
				const text = (
					<View style={{ flex: wide ? 1 : undefined, minWidth: 0 }}>
						<AppText size="xl" weight="heavy" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{it.value}</AppText>
						<AppText size="sm" color="muted" numberOfLines={2}>{it.label}</AppText>
						{it.hint ? <AppText size="xs" color="muted" numberOfLines={1} style={{ marginTop: 2 }}>{it.hint}</AppText> : null}
					</View>
				);
				return (
					<Pressable key={it.label} disabled={!it.onPress} onPress={it.onPress} accessibilityRole="button" accessibilityLabel={`${it.label}, ${it.value}${it.hint ? ", " + it.hint : ""}`} style={({ pressed }) => [{ flex: 1, minWidth: 0, borderRadius: radius.lg, paddingVertical: 12, paddingHorizontal: 12, backgroundColor: it.active ? colors.accentSoft : colors.surface, borderWidth: it.active ? 2 : 1, borderColor: it.active ? colors.primary : colors.border, opacity: pressed ? 0.75 : 1 }, shadow("sm")]} accessibilityState={{ selected: !!it.active }}>
						{wide ? (
							<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
								{icon}
								{text}
								{it.onPress ? <Icon name="chevron" size={16} color={colors.muted} /> : null}
							</View>
						) : (
							<View style={{ gap: 10 }}>
								<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
									{icon}
									{it.onPress ? <Icon name="chevron" size={15} color={colors.muted} /> : null}
								</View>
								{text}
							</View>
						)}
					</Pressable>
				);
			})}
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

// A list row: a solid initials avatar, the name, one grey line, and a date pill on the right.
export function TaskRow({ title, sub, value, color = "muted", onPress, last }: { title: string; sub?: string; value?: string; color?: ColorName; onPress?: () => void; last?: boolean }) {
	const { colors, dark } = useTheme();
	const late = color === "danger";
	const tone = toneOf(title, dark);
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 })}>
			<View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: late ? colors.danger + "1a" : tone.bg, alignItems: "center", justifyContent: "center" }}>
				{late ? null : <GradientFill colors={soft(tone.bg, dark)} radius={14} />}
				<AppText weight="bold" style={{ color: late ? colors.danger : tone.fg, fontSize: 15 }}>{initials(title).toUpperCase() || "?"}</AppText>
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
