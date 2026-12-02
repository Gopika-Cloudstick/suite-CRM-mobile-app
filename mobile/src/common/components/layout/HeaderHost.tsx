import { useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes, spacing } from "@/common/theme/tokens";
import { useHeaderStore } from "@/common/utils/header";
import { TAB_NAMES, useLanded } from "@/common/utils/tabState";

// The one screen header: flat, on the page colour, no curve. Main pages show a menu button
// and a bell; every other page shows a back arrow. The title is 22pt bold.
export function HeaderHost() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const live = useHeaderStore();
	const landed = useLanded();
	// Keep showing the last header while a screen is changing, so the bar never blinks out or dims between pages.
	const [kept, setKept] = useState(live);
	if (live && live !== kept) setKept(live);
	const header = live ?? kept;
	if (!header) return null;
	const { title, root, route } = header;
	// A main page's own action waits until the pager has come to rest on that page.
	const page = root && route && route !== "more" ? TAB_NAMES.indexOf(route as (typeof TAB_NAMES)[number]) : -1;
	const right = page >= 0 && page !== landed ? null : header.right;
	const btn = { width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" } as const;

	return (
		<View style={{ paddingTop: insets.top, backgroundColor: colors.header, zIndex: 20 }}>
			<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, paddingHorizontal: spacing.s1 + 8, minHeight: sizes.header }}>
				{root && route !== "more" ? (
					<Pressable onPress={() => router.navigate("/more")} accessibilityRole="button" accessibilityLabel="Open menu" style={btn}>
						<Icon name="menu" size={24} color={colors.onHeader} />
					</Pressable>
				) : (
					// Every screen that is not one of the main tabs has a back button; so does More, which returns to the screen it was opened from.
					<Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" style={btn}>
						<Icon name="back" size={20} color={colors.onHeader} />
					</Pressable>
				)}
				<AppText size="xxl" weight="bold" numberOfLines={1} style={{ flex: 1, color: colors.onHeader }}>{title}</AppText>
				{right}
				{root ? (
					<Pressable onPress={() => router.push("/reminders")} accessibilityRole="button" accessibilityLabel="Reminders" style={[btn, { borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}>
						<Icon name="bell" size={20} color={colors.text} />
						<View style={{ position: "absolute", top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.surface }} />
					</Pressable>
				) : null}
			</View>
		</View>
	);
}
