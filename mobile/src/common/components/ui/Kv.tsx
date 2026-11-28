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
		<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 16, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
			<AppText color="muted" style={{ flexShrink: 1, maxWidth: "60%" }}>{label}</AppText>
			<View style={{ flex: 1, minWidth: 0 }}>
				{typeof value === "string" || typeof value === "number" ? (
					<AppText weight={total ? "heavy" : "semibold"} align="right">{value}</AppText>
				) : (
					// Pills and other elements size themselves; keep them on the right edge with the text values.
					<View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>{value}</View>
				)}
			</View>
		</View>
	);
}

export function KvList({ rows }: { rows: [string, ReactNode, boolean?][] }) {
	return <>{rows.map(([l, v, t], i) => <Kv key={l + i} label={l} value={v} total={t} last={i === rows.length - 1} />)}</>;
}
