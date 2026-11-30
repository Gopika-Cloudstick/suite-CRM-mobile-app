import { Animated, FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useRoute } from "expo-router";
import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { GestureDetector, type usePanGesture } from "react-native-gesture-handler";

import { EdgeFade } from "@/common/components/layout/EdgeFade";
import { syncAll } from "@/common/api/sync";
import { toast } from "@/common/utils/toast";
import { HeaderAction } from "@/common/components/ui/HeaderAction";
import { JoinedItem } from "@/common/components/ui/FindList";
import { Toast } from "@/common/components/ui/Toast";
import { tabBarHidden, useTabBarScroll } from "@/common/hooks/useTabBarScroll";
import { registerRootHeader, setHeader } from "@/common/utils/header";
import { useTheme } from "@/common/theme/ThemeProvider";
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
	// Join the rows into one rounded, bordered group split by hairlines (the Find list look). Heading items
	// (isHead) break the group, so each heading starts a new one.
	joined?: boolean;
	isHead?: (item: T) => boolean;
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
	const topPad = root ? spacing.s4 : 12;
	const topGap = root ? 12 : 8;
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
			await Promise.all([onRefresh ? Promise.resolve(onRefresh()) : syncAll().catch((e) => toast(e instanceof Error ? e.message : "Could not refresh")), new Promise((done) => setTimeout(done, MIN_REFRESH_MS))]);
		} finally {
			setRefreshing(false);
		}
	}, [onRefresh]);
	const refreshControl = canRefresh ? (
		<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.surface} progressViewOffset={refreshOffset} />
	) : undefined;
	// Publish title/actions to the fixed header above the navigator while this screen is in front.
	useLayoutEffect(() => {
		const h = { title, root: !!root, right: fab ? <>{right}<HeaderAction icon="plus" label={fab.label} onPress={fab.onPress} /></> : right, route: routeName };
		if (focused) setHeader(h);
		else if (root) registerRootHeader(h);
	});

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
			<SwipeBody swipe={swipe} top={top ? <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: topGap }}>{top}</View> : null}>
			<View style={{ flex: 1 }}>
			{list ? (
				<FlatList
					data={list.data}
					keyExtractor={list.keyOf}
					renderItem={({ item, index }) => {
						if (!list.joined) return <View style={{ marginBottom: list.gap ?? spacing.s3 }}>{list.render(item)}</View>;
						const head = (x: T | undefined) => x === undefined || !!list.isHead?.(x);
						if (list.isHead?.(item)) return <View>{list.render(item)}</View>;
						return <JoinedItem first={head(list.data[index - 1])} last={head(list.data[index + 1])}>{list.render(item)}</JoinedItem>;
					}}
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
				<View style={{ position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 10) + 4, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
					{bar}
				</View>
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
