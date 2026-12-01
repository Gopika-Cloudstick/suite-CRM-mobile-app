import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { Label, Panel } from "@/common/components/ui/Pipeline";
import { useTheme } from "@/common/theme/ThemeProvider";
import type { MenuGroup } from "../utils/menu";

// One menu section: a bold heading, then a white panel of rows (icon tile, name, arrow) split by hairlines.
export function MenuGroupCard({ title, items }: MenuGroup) {
	const { colors } = useTheme();
	return (
		<View>
			<Label title={title} />
			<Panel style={{ paddingVertical: 4 }}>
				{items.map((it, i) => (
					<Pressable key={it.label} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => router.push(it.href)} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
						<View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}><Icon name={it.icon} size={18} color={colors.primary} /></View>
						<AppText weight="semibold" style={{ flex: 1 }} numberOfLines={1}>{it.label}</AppText>
						<Icon name="chevron" size={16} color={colors.muted} />
					</Pressable>
				))}
			</Panel>
		</View>
	);
}
