import { useEffect, useState } from "react";
import { Animated, Image, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes, spacing } from "@/common/theme/tokens";
import { useHeaderStore } from "@/common/utils/header";

// The snowflake mark of the Urban Club logo, cropped from the full logo image (the wordmark below it is cut off).
function LogoMark({ tint }: { tint?: string }) {
	return (
		<View style={{ width: 40, height: 26, overflow: "hidden" }}>
			<Image source={require("../../../../assets/images/logo.png")} style={{ position: "absolute", width: 107, height: 41, left: -33, top: 1, tintColor: tint }} resizeMode="stretch" accessibilityLabel="Urban Club" />
		</View>
	);
}

// The one screen header: flat, on the page colour, no curve. Main pages show the user's avatar (opens the menu)
// and a bell; every other page shows a back arrow. The title is 20pt semibold.
export function HeaderHost() {
	const { colors, dark } = useTheme();
	const insets = useSafeAreaInsets();
	const header = useHeaderStore();
	const [fade] = useState(() => new Animated.Value(1));
	const shown = header ? header.route + "|" + header.title : "";
	useEffect(() => {
		fade.setValue(0.25);
		Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
	}, [shown, fade]);
	if (!header) return null;
	const { title, root, right, route } = header;
	const btn = { width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" } as const;

	return (
		<View style={{ paddingTop: insets.top, backgroundColor: colors.header, zIndex: 20 }}>
			<Animated.View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, paddingHorizontal: spacing.s1 + 8, minHeight: sizes.header, opacity: fade }}>
				{root && route !== "more" ? (
					<Pressable onPress={() => router.navigate("/more")} accessibilityRole="button" accessibilityLabel="Open menu" style={btn}>
						<LogoMark tint={dark ? colors.onHeader : undefined} />
					</Pressable>
				) : (
					// Every screen that is not one of the main tabs has a back button; so does More, which returns to the screen it was opened from.
					<Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button" accessibilityLabel="Back" style={btn}>
						<Icon name="back" size={20} color={colors.onHeader} />
					</Pressable>
				)}
				<AppText size="xxl" weight="semibold" numberOfLines={1} style={{ flex: 1, color: colors.onHeader }}>{title}</AppText>
				{right}
				{root ? (
					<Pressable onPress={() => router.push("/reminders")} accessibilityRole="button" accessibilityLabel="Reminders" style={btn}>
						<Icon name="bell" color={colors.muted} />
						<View style={{ position: "absolute", top: 11, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger, borderWidth: 1.5, borderColor: colors.header }} />
					</Pressable>
				) : null}
			</Animated.View>
		</View>
	);
}
