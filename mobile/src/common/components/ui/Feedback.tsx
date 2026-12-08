import { Pressable, View } from "react-native";
import { useState, type ReactNode } from "react";

import { AppText } from "./AppText";
import { GradientFill } from "./Gradient";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

interface BannerProps {
	color: ColorName;
	title: string;
	text: string;
	action?: ReactNode;
	/** No space below, for a screen whose next card already spaces itself. */
	flush?: boolean;
}

export function Banner({ color, title, text, action, flush }: BannerProps) {
	const { colors } = useTheme();
	return (
		<View style={{ borderRadius: radius.lg, padding: spacing.s4, paddingVertical: spacing.s4, borderWidth: 1, borderColor: colors[color] + "66", backgroundColor: colors[color] + "17", marginBottom: flush ? 0 : spacing.s4 }}>
			<AppText weight="bold" style={{ color: colors[color] }}>{title}</AppText>
			<AppText size="sm" style={{ marginTop: spacing.s2, lineHeight: 20 }}>{text}</AppText>
			{action}
		</View>
	);
}

export interface AlertItem {
	title: string;
	code: string;
	route: string;
	tag: string;
	late: boolean;
	onPress?: () => void;
}

// A compact warning: one tinted line (icon, summary, count) that opens to a short list of the items.
export function AlertList({ title, subtitle, items }: { title: string; subtitle: string; items: AlertItem[] }) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const lateCount = items.filter((i) => i.late).length;
	// A warning is always red, whether the items are due today or already overdue.
	const accent = colors.danger;
	return (
		<View style={{ borderRadius: radius.lg, backgroundColor: accent + "12", borderWidth: 1, borderColor: accent + "55", overflow: "hidden" }}>
			<Pressable onPress={() => setOpen((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
				<View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: accent }}>
					<Icon name="alert" size={17} color="#ffffff" />
				</View>
				<View style={{ flex: 1, minWidth: 0 }}>
					<AppText weight="bold" numberOfLines={1} style={{ color: accent }}>{title} ({items.length})</AppText>
					<AppText size="xs" numberOfLines={1} style={{ color: colors.muted }}>{lateCount ? lateCount + " overdue" : "Due today"} · {subtitle}</AppText>
				</View>
				<View style={{ transform: [{ rotate: open ? "270deg" : "90deg" }] }}>
					<Icon name="chevron" size={18} color={accent} />
				</View>
			</Pressable>
			{open ? (
				<View style={{ paddingHorizontal: 12, paddingBottom: 10, gap: 8, borderTopWidth: 1, borderTopColor: accent + "33", paddingTop: 10 }}>
					{items.map((it) => (
						<Pressable key={it.code + it.route} accessibilityRole="button" accessibilityLabel={`Open ${it.title}`} onPress={it.onPress} disabled={!it.onPress} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
							<View style={{ flex: 1, minWidth: 0 }}>
								<AppText size="md" weight="semibold" numberOfLines={1}>{it.title} <AppText size="sm" style={{ color: colors.muted }}>{it.code}</AppText></AppText>
								<AppText size="xs" numberOfLines={1} style={{ color: colors.muted }}>{it.route}</AppText>
							</View>
							<AppText size="xs" weight="bold" style={{ color: colors.danger }}>{it.tag}</AppText>
						</Pressable>
					))}
				</View>
			) : null}
		</View>
	);
}

interface NoteProps {
	color: ColorName;
	icon: IconName;
	title: string;
	text: string;
	action?: ReactNode;
	onPress?: () => void;
	chevron?: boolean;
	/** No space below the note, for a screen that spaces its cards itself. */
	flush?: boolean;
}

export function Note({ color, icon, title, text, action, onPress, chevron, flush }: NoteProps) {
	const { colors } = useTheme();
	const body = (
		<View style={{ flexDirection: "row", alignItems: action ? "flex-start" : "center", gap: 12, padding: 14, paddingLeft: 16, borderRadius: radius.lg, backgroundColor: colors[color] + "1a", borderWidth: 1, borderColor: colors[color] + "4d", marginBottom: flush ? 0 : spacing.s4 }}>
			<View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors[color] + "29" }}>
				<Icon name={icon} size={18} color={colors[color]} />
			</View>
			<View style={{ flex: 1, minWidth: 0, gap: 2 }}>
				<AppText weight="bold" style={{ color: colors[color] }}>{title}</AppText>
				<AppText size="sm" color="muted">{text}</AppText>
				{action ? <View style={{ marginTop: spacing.s3, alignSelf: "stretch" }}>{action}</View> : null}
			</View>
			{chevron ? <Icon name="chevron" size={16} color={colors.muted} /> : null}
		</View>
	);
	return onPress ? <Pressable onPress={onPress} accessibilityRole="button">{body}</Pressable> : body;
}

export function Progress({ pct, color = "success" }: { pct: number; color?: ColorName }) {
	const { colors } = useTheme();
	return (
		<View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden", marginVertical: 6 }}>
			<View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: "100%", backgroundColor: colors[color] }} />
		</View>
	);
}

// Bars step down through the shades of the brand blue, so a list reads as one series.
export function BarList({ rows, fmt }: { rows: [string, number][]; fmt: (n: number) => string }) {
	const { colors } = useTheme();
	const mx = Math.max(...rows.map((r) => r[1]), 1);
	return (
		<View style={{ gap: 14 }}>
			{rows.map(([l, v], i) => (
				<View key={l}>
					<View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
						<AppText size="base" weight="medium">{l}</AppText>
						<AppText size="base" weight="bold">{fmt(v)}</AppText>
					</View>
					<View style={{ height: 10, backgroundColor: colors.tabIdle, borderRadius: 5, overflow: "hidden" }}>
						<View style={{ width: `${(v / mx) * 100}%`, height: "100%", backgroundColor: [colors.primary, colors.shade2, colors.shade1, colors.shade4][Math.min(i, 3)], borderRadius: 5 }}><GradientFill horizontal colors={[[colors.primary, colors.shade2, colors.shade1, colors.shade4][Math.min(i, 3)], [colors.shade2, colors.shade1, colors.shade4, colors.shade4][Math.min(i, 3)]]} radius={5} /></View>
					</View>
				</View>
			))}
		</View>
	);
}

export interface StepItem {
	label: string;
	hint?: string;
	done: boolean;
}

export function Stepper({ steps, current }: { steps: StepItem[]; current: number }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "flex-start", marginVertical: 4 }}>
			{steps.map((s, i) => {
				const now = i === current;
				const bg = s.done ? colors.success : now ? colors.primary : colors.surface;
				const fg = s.done ? colors.surface : now ? colors.onPrimary : colors.muted;
				return (
					// Equal columns with no inner padding and a minimum width of zero, so a long label wraps inside its own
					// column instead of pushing into its neighbour.
					<View key={s.label} style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
						{/* The line to the previous step (left half) and to the next step (right half) are drawn first and end at this circle's
						    centre, so the circle, drawn after them, always covers the line instead of being crossed by it. */}
						{i > 0 ? <View style={{ position: "absolute", top: 13, left: 0, right: "50%", height: 2, backgroundColor: s.done ? colors.success : colors.border }} /> : null}
						{i < steps.length - 1 ? <View style={{ position: "absolute", top: 13, left: "50%", right: 0, height: 2, backgroundColor: steps[i + 1].done ? colors.success : colors.border }} /> : null}
						<View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: s.done ? colors.success : now ? colors.primary : colors.border, backgroundColor: bg, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
							<AppText size="md" weight="bold" style={{ color: fg }}>{s.done ? "✓" : String(i + 1)}</AppText>
						</View>
						<AppText weight={now ? "bold" : "semibold"} color={s.done || now ? "text" : "muted"} align="center" style={{ fontSize: 10, lineHeight: 13, paddingHorizontal: 3 }}>{s.label}</AppText>
						{s.hint ? <AppText color="muted" align="center" style={{ fontSize: 9, lineHeight: 12, marginTop: 1 }}>{s.hint}</AppText> : null}
					</View>
				);
			})}
		</View>
	);
}
