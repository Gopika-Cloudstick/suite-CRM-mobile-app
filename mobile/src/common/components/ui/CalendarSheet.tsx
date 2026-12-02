import { useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "./AppText";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, spacing } from "@/common/theme/tokens";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEK = ["S", "M", "T", "W", "T", "F", "S"];
const CELL = 44;

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const monthKey = (y: number, m: number) => y * 12 + m;
const parse = (v: string) => ({ y: +v.slice(0, 4), m: +v.slice(5, 7) - 1 });

interface Props {
	visible: boolean;
	title: string;
	value: string;
	min?: string;
	max?: string;
	/** A required field has no Clear button: it can be changed but never left empty. */
	req?: boolean;
	onPick: (v: string) => void;
	onClose: () => void;
}

// A month calendar in a bottom sheet, the same on iOS and Android. The system date dialogs cannot carry Clear and
// Today buttons, and cannot grey out the days outside a From / To range, so dates are picked here instead.
export function CalendarSheet({ visible, title, value, min, max, req, onPick, onClose }: Props) {
	// The calendar remembers the month you paged to; a fresh session each time the sheet opens starts it on the picked date again.
	const [session, setSession] = useState(0);
	const [wasOpen, setWasOpen] = useState(false);
	if (visible !== wasOpen) {
		setWasOpen(visible);
		if (visible) setSession((s) => s + 1);
	}
	const todayOk = (!min || TODAY >= min) && (!max || TODAY <= max);
	const finish = (v: string) => { onPick(v); onClose(); };

	return (
		<Sheet
			visible={visible}
			title={title}
			onClose={onClose}
			footer={
				<View style={{ flexDirection: "row", gap: spacing.s2 }}>
					{req ? null : <Button label="Clear" variant="ghost" flex={1} disabled={!value} onPress={() => finish("")} />}
					<Button label="Today" variant="ghost" flex={1} disabled={!todayOk} onPress={() => finish(TODAY)} />
				</View>
			}
		>
			<Month key={session} value={value} min={min} max={max} onPick={finish} />
		</Sheet>
	);
}

function Month({ value, min, max, onPick }: { value: string; min?: string; max?: string; onPick: (v: string) => void }) {
	const { colors } = useTheme();
	// Open on the picked date; with none, on today, nudged into the allowed range.
	const start = parse(value || (min && TODAY < min ? min : max && TODAY > max ? max : TODAY));
	const [view, setView] = useState(start);

	const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
	const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
	const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
	// Always six week rows (the most any month needs) so the grid keeps one height whatever month is shown.
	while (cells.length < 42) cells.push(null);

	const here = monthKey(view.y, view.m);
	const canPrev = !min || monthKey(parse(min).y, parse(min).m) < here;
	const canNext = !max || monthKey(parse(max).y, parse(max).m) > here;
	const go = (by: number) => setView(({ y, m }) => { const t = y * 12 + m + by; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; });

	const nav = (label: string, onPress: () => void, enabled: boolean, node: React.ReactNode) => (
		<Pressable accessibilityRole="button" accessibilityLabel={label} disabled={!enabled} onPress={onPress} hitSlop={4} style={{ width: CELL, height: CELL, alignItems: "center", justifyContent: "center", opacity: enabled ? 1 : 0.3 }}>
			{node}
		</Pressable>
	);

	return (
		<View style={{ paddingBottom: spacing.s2 }}>
			<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.s2 }}>
				{nav("Previous year", () => go(-12), !min || monthKey(parse(min).y, parse(min).m) <= here - 12, <AppText weight="bold" color="muted">«</AppText>)}
				{nav("Previous month", () => go(-1), canPrev, <Icon name="back" size={18} color={colors.text} />)}
				<AppText weight="bold" align="center" style={{ flex: 1 }}>{MONTHS[view.m]} {view.y}</AppText>
				{nav("Next month", () => go(1), canNext, <Icon name="chevron" size={18} color={colors.text} />)}
				{nav("Next year", () => go(12), !max || monthKey(parse(max).y, parse(max).m) >= here + 12, <AppText weight="bold" color="muted">»</AppText>)}
			</View>
			<View style={{ flexDirection: "row" }}>
				{WEEK.map((w, i) => (
					<View key={i} style={{ flex: 1, height: 32, alignItems: "center", justifyContent: "center" }}>
						<AppText size="sm" weight="semibold" color="muted">{w}</AppText>
					</View>
				))}
			</View>
			{Array.from({ length: cells.length / 7 }, (_, r) => (
				<View key={r} style={{ flexDirection: "row" }}>
					{cells.slice(r * 7, r * 7 + 7).map((d, c) => {
						if (!d) return <View key={c} style={{ flex: 1, height: CELL }} />;
						const v = iso(view.y, view.m, d);
						const off = (!!min && v < min) || (!!max && v > max);
						const on = v === value;
						return (
							<Pressable
								key={c}
								accessibilityRole="button"
								accessibilityLabel={v}
								accessibilityState={{ selected: on, disabled: off }}
								disabled={off}
								onPress={() => onPick(v)}
								style={{ flex: 1, height: CELL, alignItems: "center", justifyContent: "center" }}
							>
								<View style={{ width: 38, height: 38, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: on ? colors.primary : "transparent", borderWidth: v === TODAY && !on ? 1 : 0, borderColor: colors.primary, opacity: off ? 0.3 : 1 }}>
									<AppText weight={on || v === TODAY ? "bold" : "regular"} style={{ color: on ? colors.onPrimary : colors.text }}>{d}</AppText>
								</View>
							</Pressable>
						);
					})}
				</View>
			))}
		</View>
	);
}
