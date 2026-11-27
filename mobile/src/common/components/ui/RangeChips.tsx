import { ChipRow } from "./Chips";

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
