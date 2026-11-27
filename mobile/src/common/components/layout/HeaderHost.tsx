import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes, spacing } from "@/common/theme/tokens";
import { useHeaderStore } from "@/common/utils/header";

export function HeaderHost() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const header = useHeaderStore();
	if (!header) return null;
	const { title, root, right, route } = header;

	return (
		<View style={{ paddingTop: insets.top, backgroundColor: colors.header, zIndex: 20 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, paddingHorizontal: spacing.screenX, minHeight: sizes.header }}>
				{root ? (
					route === "more" ? null : (
						<Pressable onPress={() => router.navigate("/more")} accessibilityRole="button" accessibilityLabel="Open menu" style={{ width: sizes.control, height: sizes.control, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
							<Icon name="menu" color={colors.onHeader} />
						</Pressable>
					)
				) : (
					<Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" style={{ width: sizes.control, height: sizes.control, marginLeft: -12, alignItems: "center", justifyContent: "center" }}>
						<Icon name="back" color={colors.onHeader} />
					</Pressable>
				)}
				<AppText size="xl" weight="bold" numberOfLines={1} style={{ flex: 1, color: colors.onHeader }}>{title}</AppText>
				{right}
				{root ? (
					<Pressable onPress={() => router.push("/reminders")} accessibilityRole="button" accessibilityLabel="Reminders" style={{ width: sizes.control, height: sizes.control, marginRight: -8, alignItems: "center", justifyContent: "center" }}>
						<Icon name="bell" color={colors.onHeader} />
						<View style={{ position: "absolute", top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.header }} />
					</Pressable>
				) : null}
			</View>
		</View>
	);
}
