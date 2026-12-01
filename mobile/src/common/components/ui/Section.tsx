import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";

interface Props {
	title: string;
	right?: ReactNode;
	first?: boolean;
}

export function Section({ title, right, first }: Props) {
	return (
		<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: first ? 0 : 24, marginBottom: 10, minHeight: 32 }}>
			<AppText size="xxl" weight="bold">{title}</AppText>
			{right}
		</View>
	);
}

export function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
	return (
		<Pressable onPress={onPress} hitSlop={10} accessibilityRole="link" style={{ minHeight: 32, justifyContent: "center" }}>
			<AppText size="md" weight="semibold" color="link">{label}</AppText>
		</Pressable>
	);
}
