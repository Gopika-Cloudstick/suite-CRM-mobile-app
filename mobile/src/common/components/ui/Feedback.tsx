import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";
import type { ColorName } from "@/common/theme/tokens";

interface BannerProps {
	color: ColorName;
	title: string;
	text: string;
	action?: ReactNode;
}

export function Banner({ color, title, text, action }: BannerProps) {
	const { colors } = useTheme();
	return (
		<View style={{ borderRadius: radius.lg, padding: spacing.s4, paddingVertical: spacing.s3, borderWidth: 1, borderColor: colors[color] + "66", backgroundColor: colors[color] + "17", marginBottom: spacing.s3 }}>
			<AppText weight="bold" style={{ color: colors[color] }}>{title}</AppText>
			<AppText size="sm" style={{ marginTop: 2 }}>{text}</AppText>
			{action}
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
		<View style={{ flexDirection: "row", alignItems: action ? "flex-start" : "center", gap: 12, padding: 14, paddingLeft: 16, borderRadius: radius.lg, backgroundColor: colors[color] + "1a", borderWidth: 1, borderColor: colors[color] + "4d", marginBottom: flush ? 0 : spacing.s3 }}>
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

// Bars are one blue, fading with rank, so a list reads as a single series.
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
						<View style={{ width: `${(v / mx) * 100}%`, height: "100%", backgroundColor: colors.primary, opacity: Math.max(0.4, 1 - i * 0.15), borderRadius: 5 }} />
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
