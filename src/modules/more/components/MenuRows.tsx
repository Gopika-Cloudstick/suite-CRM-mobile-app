import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Card } from "@/common/components/ui/Card";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { spacing } from "@/common/theme/tokens";
import type { MenuGroup } from "../utils/menu";

export function MenuGroupCard({ title, items }: MenuGroup) {
	const { colors } = useTheme();
	return (
		<View style={{ marginTop: spacing.s4 }}>
			<AppText size="sm" weight="semibold" color="muted" style={{ marginBottom: spacing.s2, marginLeft: spacing.s1 }}>{title}</AppText>
			<Card flush style={{ marginTop: 0, overflow: "hidden" }}>
				{items.map((it, i) => (
					<Pressable key={it.label} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => router.push(it.href)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.s3, minHeight: 52, paddingHorizontal: spacing.s4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
						<Icon name={it.icon} size={20} color={colors.primary} />
						<AppText weight="medium" style={{ flex: 1 }} numberOfLines={1}>{it.label}</AppText>
						<Icon name="chevron" size={18} color={colors.muted} />
					</Pressable>
				))}
			</Card>
		</View>
	);
}
