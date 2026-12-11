import { FlatList, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useRoute } from "expo-router";
import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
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
import { SwipeGestureContext } from "@/common/utils/swipeContext";
import { useKeyboardOverlap, useKeyboardReveal, type ViewRef } from "@/common/hooks/useKeyboardReveal";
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
	// Opt-in: the list always has a little room to scroll and pull, even when its rows fit on the screen (for pages whose fixed top block leaves a short viewport).
	alwaysScroll?: boolean;
	bar?: ReactNode;
	fab?: Fab;
	list?: ListSpec<T>;
	children?: ReactNode;
}

const MIN_REFRESH_MS = 700;

export function Screen<T = never>({ title, root, right, pinned, top, swipe, onRefresh, refresh, refreshOffset, alwaysScroll, bar, fab, list, children }: Props<T>) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	// The header curve is drawn over the top of the page; ordinary pages start below it, so the first card never sits under a corner.
	// The first card or hero adds its own top margin, so this is 28 (the curve) less that.
	const topPad = root ? spacing.s4 : 12;
	const topGap = root ? 12 : 8;
	const tabSpace = root ? sizes.tabbar + insets.bottom + spacing.s5 : spacing.s6 + insets.bottom;
	// The bottom bar sits below the list (not over it), so the keyboard lifts it and the list ends above it.
	const barSpace = bar ? spacing.s5 : tabSpace;
	const tabScroll = useTabBarScroll(!!root);
	// Keep the field being typed in above the keyboard: the screen shrinks for the keyboard, then scrolls to the field.
	const box = useRef<ViewRef>(null);
	const listRef = useRef<FlatList<T>>(null);
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
	const offsetY = useRef(0);
	// The header sits above this screen, and on iOS the keyboard-avoiding view must be told how far down the screen it starts, or it
	// lifts the bottom bar too little and the keyboard covers part of it. Measured from a zero-height marker at the very top of the view.
	const anchor = useRef<ViewRef>(null);
	const [kavTop, setKavTop] = useState(0);
	const measureTop = useCallback(() => {
		if (Platform.OS !== "ios") return;
		anchor.current?.measureInWindow((_x, y) => setKavTop((prev) => (Math.abs(prev - y) < 0.5 ? prev : Math.max(0, y))));
	}, []);
	const [viewH, setViewH] = useState(0);
	const rootRef = useRef<ViewRef>(null);
	const { spacerStyle, open: kbOpenSV, onLayout: onRootLayout } = useKeyboardOverlap(rootRef);
	const barRest = Math.max(insets.bottom, 10) + 4;
	// The bar's bottom gap (room for the nav bar) closes as the keyboard opens, in step with it.
	const barStyle = useAnimatedStyle(() => ({ paddingBottom: interpolate(kbOpenSV.get(), [0, 1], [barRest, 10]) }));
	useKeyboardReveal(box, (dy) => {
		const y = Math.max(0, offsetY.current + dy);
		listRef.current?.scrollToOffset({ offset: y, animated: true });
		scrollRef.current?.scrollTo({ y, animated: true });
	});
	// No fade under the top edge: content simply slides under the header, which is the same colour as the page, so nothing
	// washes over cards (a fade there tinted dark cards and looked like a blur).
	const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
		tabScroll(e);
		offsetY.current = e.nativeEvent.contentOffset.y;
	}, [tabScroll]);
	// The floating tab bar slides away while scrolling down; its fade goes with it.
	const bottomFade = tabBarHidden.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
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

	return (
		<KeyboardAvoidingView enabled={Platform.OS === "ios"} behavior="padding" keyboardVerticalOffset={kavTop + (Platform.OS === "ios" ? Math.max(insets.bottom, 10) - 4 : 0)} style={{ flex: 1, backgroundColor: colors.bg }}>
			<View ref={rootRef} onLayout={onRootLayout} pointerEvents="none" style={StyleSheet.absoluteFill} />
			<View ref={anchor} onLayout={measureTop} pointerEvents="none" style={{ height: 0 }} />
			<HeaderPublisher title={title} root={!!root} right={fab ? <>{right}<HeaderAction icon="plus" label={fab.label} onPress={fab.onPress} /></> : right} />
			<SwipeBody swipe={swipe} top={top ? <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: topGap }}>{top}</View> : null}>
			{/* The pinned block (search, filters) sits above the scroller, never inside it, so rows can not slide over it. */}
			{pinned ? <View style={{ backgroundColor: colors.bg, paddingHorizontal: spacing.screenX, paddingTop: topGap, paddingBottom: spacing.s3, zIndex: 5 }}>{pinned}</View> : null}
			<View ref={box} style={{ flex: 1 }} onLayout={alwaysScroll ? (e) => setViewH(Math.round(e.nativeEvent.layout.height)) : undefined}>
			{list ? (
				<FlatList
						ref={listRef}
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
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={16}
					removeClippedSubviews={false}
					initialNumToRender={8}
					maxToRenderPerBatch={4}
					windowSize={5}
					alwaysBounceVertical={!!alwaysScroll}
					overScrollMode={alwaysScroll ? "always" : undefined}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 4 : topPad, ...(alwaysScroll && viewH ? { minHeight: viewH + 1 } : {}) }}
					ListHeaderComponent={<View>{children}</View>}
					ListEmptyComponent={list.empty as React.ReactElement}
				/>
			) : (
				<ScrollView
						ref={scrollRef}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					refreshControl={refreshControl}
					showsVerticalScrollIndicator={false}
						onScroll={onScroll}
						scrollEventThrottle={16}
					contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: barSpace, paddingTop: pinned ? 4 : topPad }}
				>
					<View>{children}</View>
				</ScrollView>
			)}
			{/* Soft edges: content fades out above the floating tab bar. */}
			{root ? <EdgeFade edge="bottom" size={sizes.tabbar + insets.bottom + 12} opacity={bottomFade} /> : null}
			{/* The tall fade above goes away with the tab bar; this thin one stays, so the page never ends in a hard line at the screen edge. */}
			{root ? <EdgeFade edge="bottom" size={28} opacity={1} /> : null}
			</View>
			</SwipeBody>
			{bar ? (
				<Animated.View style={[{ flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 10, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }, barStyle]}>
					{bar}
				</Animated.View>
			) : null}
			<Animated.View pointerEvents="none" style={spacerStyle} />
			<Toast />
		</KeyboardAvoidingView>
	);
}

// Publishes this screen's title / actions to the fixed header while it is in front. It lives in its own small component,
// so a page gaining or losing focus (every swipe) re-renders only this, never the whole list underneath.
function HeaderPublisher({ title, root, right }: { title: string; root: boolean; right: ReactNode }) {
	const focused = useIsFocused();
	const route = useRoute().name;
	useLayoutEffect(() => {
		const h = { title, root, right, route };
		if (focused) setHeader(h);
		else if (root) registerRootHeader(h);
	});
	return null;
}

// The page body, optionally draggable sideways. Without `swipe` it adds nothing around the list.
function SwipeBody({ swipe, top, children }: { swipe?: SwipeSpec; top?: ReactNode; children: ReactNode }) {
	if (!swipe) return <>{top}{children}</>;
	return (
		<SwipeGestureContext.Provider value={swipe.gesture}>
			<GestureDetector gesture={swipe.gesture}>
				<View style={{ flex: 1 }}>
					{top}
					{children}
				</View>
			</GestureDetector>
		</SwipeGestureContext.Provider>
	);
}
