import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { Label } from "@/common/components/ui/Pipeline";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { MenuGroup } from "../utils/menu";

// One menu section: a small grey heading, then plain rows (icon, name, arrow) split by hairlines.
export function MenuGroupCard({ title, items }: MenuGroup) {
	const { colors } = useTheme();
	return (
		<View>
			<Label title={title} />
			{items.map((it, i) => (
				<Pressable key={it.label} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => router.push(it.href)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
					<View style={{ width: 24, alignItems: "center" }}><Icon name={it.icon} size={18} color={colors.muted} /></View>
					<AppText weight="medium" style={{ flex: 1 }} numberOfLines={1}>{it.label}</AppText>
					<Icon name="chevron" size={16} color={colors.muted} />
				</Pressable>
			))}
		</View>
	);
}
