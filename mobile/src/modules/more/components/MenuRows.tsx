import { Pressable, View } from "react-native";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { soft, toneOf } from "@/common/theme/tones";
import { GradientFill } from "@/common/components/ui/Gradient";
import { shadow } from "@/common/theme/shadows";
import { radius } from "@/common/theme/tokens";
import type { MenuGroup } from "../utils/menu";

// One menu section: a small caps heading, then a two-column grid of tiles (icon, name). Equal tiles keep every row aligned.
export function MenuGroupCard({ title, items }: MenuGroup) {
	const { colors, dark } = useTheme();
	return (
		<View style={{ marginTop: 22 }}>
			<AppText size="sm" weight="bold" color="muted" style={{ letterSpacing: 1, textTransform: "uppercase", marginBottom: 10, paddingHorizontal: 4 }}>{title}</AppText>
			<View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
				{items.map((it) => (
					<Pressable
						key={it.label}
						accessibilityRole="button"
						accessibilityLabel={it.label}
						onPress={() => router.push(it.href)}
						style={({ pressed }) => [{ width: "48.5%", height: 104, padding: 14, justifyContent: "space-between", borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }, shadow("sm")]}
					>
						<View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: toneOf(it.label, dark).bg, alignItems: "center", justifyContent: "center" }}>
							<GradientFill colors={soft(toneOf(it.label, dark).bg, dark)} radius={12} />
							<Icon name={it.icon} size={19} color={toneOf(it.label, dark).fg} />
						</View>
						<AppText weight="semibold" numberOfLines={2} style={{ minHeight: 36 }}>{it.label}</AppText>
					</Pressable>
				))}
			</View>
		</View>
	);
}
