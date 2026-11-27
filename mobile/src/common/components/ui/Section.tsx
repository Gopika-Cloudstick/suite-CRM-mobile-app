import { Pressable, View } from "react-native";
import type { ReactNode } from "react";

import { AppText } from "./AppText";
import { spacing } from "@/common/theme/tokens";

interface Props {
	title: string;
	right?: ReactNode;
	first?: boolean;
}

export function Section({ title, right, first }: Props) {
	return (
		<View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: first ? 0 : spacing.s5, marginBottom: spacing.s2 }}>
			<AppText size="lg" weight="bold">{title}</AppText>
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
