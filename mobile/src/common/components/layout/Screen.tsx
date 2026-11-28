import { Animated, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useRoute } from "expo-router";
import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { GestureDetector, type usePanGesture } from "react-native-gesture-handler";

import { EdgeFade } from "@/common/components/layout/EdgeFade";
import { Icon } from "@/common/components/ui/Icon";
import { Toast } from "@/common/components/ui/Toast";
import { tabBarHidden, useTabBarScroll } from "@/common/hooks/useTabBarScroll";
import { registerRootHeader, setHeader } from "@/common/utils/header";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, sizes, spacing } from "@/common/theme/tokens";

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

// Sideways swipe between sub-pages of the screen (see useSwipeTabs). The gesture covers the whole screen; the
// screen draws the pages itself, so nothing here moves.
export interface SwipeSpec {
	gesture: ReturnType<typeof usePanGesture>;
}

interface Props<T> {
	title: string;
	root?: boolean;
	right?: ReactNode;
	pinned?: ReactNode;
	// Fixed block above the scrolling body (tabs, search). Unlike `pinned` it never scrolls and never slides with a swipe.
	top?: ReactNode;
	swipe?: SwipeSpec;
	// Pull down to refresh. Runs when the list is pulled past the top; the spinner stays until it finishes (and for at
	// least a moment, so the pull never looks like it did nothing). Left out, the screen still reacts to the pull; pass
	// the real reload here once a server is behind it. Off by default on screens with a bottom action bar (forms and
	// wizards), where an accidental pull would be more annoying than useful; `refresh={false}` turns it off anywhere.
	onRefresh?: () => void | Promise<void>;
	refresh?: boolean;
	// Height of anything drawn over the top of the scroller (a pinned header above the pager). The spinner is drawn
	// at the top of the scroller, so without this it would appear underneath that header and never be seen.
	refreshOffset?: number;
	bar?: ReactNode;
	fab?: Fab;
	list?: ListSpec<T>;
	children?: ReactNode;
}

const MIN_REFRESH_MS = 700;

export function Screen<T = never>({ title, root, right, pinned, top, swipe, onRefresh, refresh, refreshOffset, bar, fab, list, children }: Props<T>) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	// The header curve is drawn over the top of the page; ordinary pages start below it, so the first card never sits under a corner.
	// The first card or hero adds its own top margin, so this is 28 (the curve) less that.
	const topPad = root ? spacing.s4 : 20;
	const topGap = root ? 12 : radius.hero - 8;
	const tabSpace = root ? sizes.tabbar + insets.bottom + spacing.s5 : spacing.s6 + insets.bottom;
	const barSpace = bar ? 104 + insets.bottom : tabSpace;
	const tabScroll = useTabBarScroll(!!root);
	// How far the content has scrolled: the fade under a pinned header grows in as it moves away from the very top.
	const [scrollY] = useState(() => new Animated.Value(0));
	const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
		tabScroll(e);
		scrollY.setValue(e.nativeEvent.contentOffset.y);
	}, [tabScroll, scrollY]);
	const topFade = scrollY.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: "clamp" });
	// The floating tab bar slides away while scrolling down; its fade goes with it.
	const bottomFade = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
	const focused = useIsFocused();
	const routeName = useRoute().name;
	const canRefresh = refresh ?? !bar;
	const [refreshing, setRefreshing] = useState(false);
	const pull = useCallback(async () => {
		setRefreshing(true);
		try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); } catch { /* haptics are optional */ }
		try {
			await Promise.all([Promise.resolve(onRefresh?.()), new Promise((done) => setTimeout(done, MIN_REFRESH_MS))]);
		} finally {
			setRefreshing(false);
		}
	}, [onRefresh]);
	const refreshControl = canRefresh ? (
		<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surface} progressViewOffset={refreshOffset} />
	) : undefined;
	// Publish title/actions to the fixed header above the navigator while this screen is in front.
	useLayoutEffect(() => {
		const h = { title, root: !!root, right, route: routeName };
		if (focused) setHeader(h);
		else if (root) registerRootHeader(h);
	});
	const slide = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [0, sizes.tabbar] });
	const fabBottom = root ? sizes.tabbar + insets.bottom + 28 : insets.bottom + 28;

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
			<SwipeBody swipe={swipe} top={top ? <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: topGap }}>{top}</View> : null}>
			<View style={{ flex: 1 }}>
			{list ? (
				<FlatList
					data={list.data}
					keyExtractor={list.keyOf}
					renderItem={({ item }) => <View style={{ marginBottom: list.gap ?? spacing.s3 }}>{list.render(item)}</View>}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					refreshControl={refreshControl}
					stickyHeaderIndices={pinned ? [0] : undefined}
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={32}
					initialNumToRender={8}
					maxToRenderPerBatch={6}
					windowSize={7}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 0 : topPad }}
					ListHeaderComponent={<View>{pinned ? <View style={{ backgroundColor: colors.bg, marginHorizontal: -spacing.screenX, paddingHorizontal: spacing.screenX, paddingTop: topGap, paddingBottom: spacing.s3 }}>{pinned}</View> : null}{children}</View>}
					ListEmptyComponent={list.empty as React.ReactElement}
				/>
			) : (
				<ScrollView
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					refreshControl={refreshControl}
					stickyHeaderIndices={pinned ? [0] : undefined}
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={16}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 0 : topPad }}
				>
					{pinned ? (
						<View style={{ backgroundColor: colors.bg, marginHorizontal: -spacing.screenX, paddingHorizontal: spacing.screenX, paddingTop: topGap, paddingBottom: spacing.s3 }}>{pinned}</View>
					) : null}
					<View>{children}</View>
				</ScrollView>
			)}
			{/* Soft edges: content fades out under a pinned header (not over a sticky block of its own) and above the floating tab bar. */}
			{pinned ? null : <EdgeFade edge="top" size={28} offset={refreshOffset ?? 0} opacity={topFade} />}
			{root ? <EdgeFade edge="bottom" size={sizes.tabbar + insets.bottom + 12} opacity={bottomFade} /> : null}
			{/* The tall fade above goes away with the tab bar; this thin one stays, so the page never ends in a hard line at the screen edge. */}
			{root ? <EdgeFade edge="bottom" size={28} opacity={1} /> : null}
			</View>
			</SwipeBody>
			{bar ? (
				<View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12) + 8, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
					{bar}
				</View>
			) : null}
			{fab ? (
				<Animated.View style={{ position: "absolute", right: spacing.screenX, bottom: fabBottom, zIndex: 15, transform: root ? [{ translateY: slide }] : undefined }}>
					<Pressable onPress={fab.onPress} accessibilityRole="button" accessibilityLabel={fab.label} style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", zIndex: 15 }, shadow("md")]}>
						<Icon name="plus" size={24} color={colors.onPrimary} />
					</Pressable>
				</Animated.View>
			) : null}
			<Toast />
		</KeyboardAvoidingView>
	);
}

// The page body, optionally draggable sideways. Without `swipe` it adds nothing around the list.
function SwipeBody({ swipe, top, children }: { swipe?: SwipeSpec; top?: ReactNode; children: ReactNode }) {
	if (!swipe) return <>{top}{children}</>;
	return (
		<GestureDetector gesture={swipe.gesture}>
			<View style={{ flex: 1 }}>
				{top}
				{children}
			</View>
		</GestureDetector>
	);
}
