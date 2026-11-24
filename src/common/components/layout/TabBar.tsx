import { Animated, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Tabs } from "expo-router";
import type { ComponentProps } from "react";


import { AppText } from "@/common/components/ui/AppText";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { showTabBar, tabBarHidden } from "@/common/hooks/useTabBarScroll";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const TABS: Record<string, [string, IconName]> = {
	index: ["Home", "home"],
	bookings: ["Bookings", "calendar"],
	rentals: ["Rentals", "swap"],
	customers: ["Customers", "users"],
	more: ["More", "grid"]
};

export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const translateY = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [0, 64 + Math.max(insets.bottom, 8) + 40] });
	return (
		<Animated.View pointerEvents="box-none" style={{ transform: [{ translateY }], position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingBottom: Math.max(insets.bottom, 8) + 6 }}>
			<View style={[{ height: 64, padding: 8, borderRadius: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4, backgroundColor: colors.surface }, shadow("tab")]}>
				{state.routes.map((route, i) => {
					const meta = TABS[route.name];
					if (!meta) return null;
					const active = state.index === i;
					return (
						<Pressable
							key={route.key}
							accessibilityRole="tab"
							accessibilityLabel={meta[0]}
							accessibilityState={{ selected: active }}
							onPress={() => { showTabBar(); navigateToTab(route.key); }}
							style={{ height: 48, minWidth: 46, paddingHorizontal: active ? 15 : 0, paddingLeft: active ? 13 : 0, borderRadius: 24, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: active ? colors.primary : colors.tabIdle }}
						>
							<Icon name={meta[1]} size={20} color={active ? colors.onPrimary : colors.text} />
							{active ? <AppText size="md" weight="semibold" style={{ color: colors.onPrimary }}>{meta[0]}</AppText> : null}
						</Pressable>
					);
				})}
			</View>
		</Animated.View>
	);
}
