import { View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	label: string;
	value: ReactNode;
	total?: boolean;
	last?: boolean;
}

export function Kv({ label, value, total, last }: Props) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
			<AppText color="muted" style={{ flexShrink: 0 }}>{label}</AppText>
			<View style={{ flex: 1, alignItems: "flex-end" }}>
				{typeof value === "string" || typeof value === "number" ? (
					<AppText weight={total ? "heavy" : "semibold"} align="right">{value}</AppText>
				) : value}
			</View>
		</View>
	);
}

export function KvList({ rows }: { rows: [string, ReactNode, boolean?][] }) {
	return <>{rows.map(([l, v, t], i) => <Kv key={l + i} label={l} value={v} total={t} last={i === rows.length - 1} />)}</>;
}
