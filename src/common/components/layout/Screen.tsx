import { Animated, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import type { ReactNode } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Icon } from "@/common/components/ui/Icon";
import { Toast } from "@/common/components/ui/Toast";
import { tabBarHidden, useTabBarScroll } from "@/common/hooks/useTabBarScroll";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { sizes, spacing } from "@/common/theme/tokens";

interface Fab {
	label: string;
	onPress: () => void;
}

export interface ListSpec<T> {
	data: T[];
	render: (item: T) => ReactNode;
	keyOf: (item: T) => string;
	gap?: number;
	empty?: ReactNode;
}

interface Props<T> {
	title: string;
	root?: boolean;
	right?: ReactNode;
	pinned?: ReactNode;
	bar?: ReactNode;
	fab?: Fab;
	list?: ListSpec<T>;
	children?: ReactNode;
}

export function Screen<T = never>({ title, root, right, pinned, bar, fab, list, children }: Props<T>) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const tabSpace = root ? sizes.tabbar + insets.bottom + spacing.s5 : spacing.s6 + insets.bottom;
	const barSpace = bar ? 104 + insets.bottom : tabSpace;
	const onScroll = useTabBarScroll(!!root);
	const slide = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [0, sizes.tabbar] });
	const fabBottom = root ? sizes.tabbar + insets.bottom + 28 : insets.bottom + 28;

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
			<View style={{ paddingTop: insets.top, backgroundColor: colors.header }}>
				<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, paddingHorizontal: spacing.screenX, minHeight: sizes.header }}>
					{root ? null : (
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
			{list ? (
				<FlatList
					data={list.data}
					keyExtractor={list.keyOf}
					renderItem={({ item }) => <View style={{ marginBottom: list.gap ?? spacing.s3 }}>{list.render(item)}</View>}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					stickyHeaderIndices={pinned ? [0] : undefined}
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={16}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 0 : spacing.s4 }}
					ListHeaderComponent={<View>{pinned ? <View style={{ backgroundColor: colors.bg, marginHorizontal: -spacing.screenX, paddingHorizontal: spacing.screenX, paddingTop: 12, paddingBottom: 2, marginBottom: spacing.s3 }}>{pinned}</View> : null}{children}</View>}
					ListEmptyComponent={list.empty as React.ReactElement}
				/>
			) : (
				<ScrollView
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					stickyHeaderIndices={pinned ? [0] : undefined}
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={16}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 0 : spacing.s4 }}
				>
					{pinned ? (
						<View style={{ backgroundColor: colors.bg, marginHorizontal: -spacing.screenX, paddingHorizontal: spacing.screenX, paddingTop: 12, paddingBottom: 2, marginBottom: spacing.s3 }}>{pinned}</View>
					) : null}
					<View>{children}</View>
				</ScrollView>
			)}
			{bar ? (
				<View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 8, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
					{bar}
				</View>
			) : null}
			{fab ? (
				<Animated.View style={{ position: "absolute", right: spacing.screenX, bottom: fabBottom, zIndex: 15, transform: root ? [{ translateY: slide }] : undefined }}>
					<Pressable onPress={fab.onPress} accessibilityRole="button" accessibilityLabel={fab.label} style={[{ height: 52, paddingHorizontal: 20, borderRadius: 26, backgroundColor: colors.primary, flexDirection: "row", alignItems: "center", gap: 8, zIndex: 15 }, shadow("md")]}>
					<Icon name="plus" size={16} color={colors.onPrimary} />
					<AppText weight="bold" style={{ color: colors.onPrimary }}>{fab.label}</AppText>
				</Pressable>
				</Animated.View>
			) : null}
			<Toast />
		</KeyboardAvoidingView>
	);
}
