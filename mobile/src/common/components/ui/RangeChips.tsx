import { useState } from "react";
import { Pressable } from "react-native";

import { AppText } from "./AppText";
import { ChipRow } from "./Chips";
import { Icon } from "./Icon";
import { PickRow } from "./Rows";
import { Sheet } from "./Sheet";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";

export const RANGES: [string, string][] = [
	["today", "Today"],
	["7d", "Last 7 days"],
	["30d", "Last 30 days"],
	["month", "This month"],
	["90d", "Last 90 days"]
];

export const RANGE_MULT: Record<string, number> = { today: 1, "7d": 6, "30d": 24, month: 20, "90d": 70 };

interface Props {
	value: string;
	onChange: (v: string) => void;
	bleed?: boolean | number;
}

export function RangeChips({ value, onChange, bleed }: Props) {
	return <ChipRow value={value} onChange={onChange} options={RANGES} bleed={bleed} />;
}

// Compact dropdown for the same ranges: shows the chosen one and opens a list, so it takes one small pill of space instead of a row of chips.
export function RangeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const label = RANGES.find(([k]) => k === value)?.[1] ?? "Select";
	return (
		<>
			<Pressable accessibilityRole="button" accessibilityLabel={`Date range: ${label}`} onPress={() => setOpen(true)} hitSlop={6} style={{ minHeight: 32, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, flexDirection: "row", alignItems: "center", gap: 6 }}>
				<AppText size="sm" weight="semibold">{label}</AppText>
				<Icon name="down" size={14} color={colors.muted} />
			</Pressable>
			<Sheet visible={open} title="Date range" onClose={() => setOpen(false)}>
				{RANGES.map(([k, l]) => <PickRow key={k} title={l} on={k === value} onPress={() => { onChange(k); setOpen(false); }} />)}
			</Sheet>
		</>
	);
}
