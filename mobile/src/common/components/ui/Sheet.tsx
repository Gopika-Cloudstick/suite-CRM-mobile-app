import { useEffect, useRef, useState } from "react";
import type { ComponentRef, ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { GestureDetector, GestureHandlerRootView, ScrollView, usePanGesture, type NativeGesture } from "react-native-gesture-handler";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import type { SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "./AppText";
import { Icon } from "./Icon";
import { Toast } from "./Toast";
import { useKeyboardOverlap, useKeyboardReveal, type ViewRef } from "@/common/hooks/useKeyboardReveal";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";

interface Props {
	visible: boolean;
	title: string;
	onClose: () => void;
	children: ReactNode;
	/** Action buttons that stay fixed at the bottom of the sheet while the content above them scrolls. */
	footer?: ReactNode;
}

const OPEN_MS = 320;
const CLOSE_MS = 240;
const OPEN_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const CLOSE_EASING = Easing.bezier(0.4, 0, 1, 1);
// After a fling the sheet keeps the speed the finger left it at and only slows down, so there is no hitch at release.
const FLING_EASING = Easing.out(Easing.quad);
const MIN_CLOSE_MS = 140;

// A drag of this much (or this fast) closes the sheet; anything less springs back.
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 0.8;

function settle(ty: SharedValue<number>) {
	ty.set(withSpring(0, { damping: 28, stiffness: 320, mass: 0.9 }));
}

// One native modal that never animates by itself (animationType none). All motion is ours, on the UI thread,
// and only ever moves the panel (translateY) and fades the dim layer. Nothing animates a layout property.
//  - the dim layer fades in step with how far the panel has travelled, so nothing jumps or rides up with it,
//  - the panel slides up on open, down on close, and follows the finger while it is dragged,
//  - drag the handle/title, or pull the content down while it is scrolled to the top, to close.
//
// Size: the panel is exactly as tall as its content, up to nearly the full screen height. A short sheet is
// short, and anything that fits on the screen shows in full without scrolling; only content taller than the
// screen scrolls. There is no intermediate height cap that could push the first rows out of sight.
//
// The Modal stays mounted until the close animation has finished, and the last content is kept while it
// slides away, so a sheet whose content is cleared by its parent (for example `visible={!!row}`) does not
// collapse mid-exit.
export function Sheet({ visible, title, onClose, children, footer }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { height: winH } = useWindowDimensions();
	// iOS: the panel keeps a fixed bottom padding (no change when the keyboard opens, so nothing jumps). The keyboard-avoiding view is told
	// to lift the panel that much less, so the keyboard covers the spare padding and the buttons sit right on top of it. Android: see useKeyboardOverlap.
	const bottomPad = Math.max(insets.bottom, 18);
	const wrapRef = useRef<ViewRef>(null);
	const { spacerStyle, open: kbOpenSV, onLayout: onWrapLayout } = useKeyboardOverlap(wrapRef);
	// While the keyboard is open the panel shrinks to the room above it (the keyboard-avoiding view below), and the focused field is scrolled into view.
	const bodyBox = useRef<ViewRef>(null);
	const bodyScroll = useRef<ComponentRef<typeof ScrollView>>(null);
	const bodyOffset = useRef(0);
	useKeyboardReveal(bodyBox, (dy) => bodyScroll.current?.scrollTo({ y: Math.max(0, bodyOffset.current + dy), animated: true }));

	const ty = useSharedValue(winH); // vertical offset of the panel; winH = fully below the screen

	// Touch handlers are built once; they read the latest onClose through this ref.
	const onCloseRef = useRef(onClose);
	useEffect(() => {
		onCloseRef.current = onClose;
	});
	const panelH = useSharedValue(0); // measured height of the panel; the dim layer fades over exactly this distance
	const flingV = useSharedValue(0); // speed (px/ms) of the swipe that closed the sheet, 0 when closed by a tap

	// Pulling the content down while it is at the top closes the sheet. The scroll view is a native
	// view that claims vertical touches before any JS responder can, so this is a Gesture Handler pan
	// that runs alongside the scroll view's own gesture instead of competing with it.
	const [scrollGesture, setScrollGesture] = useState<NativeGesture | null>(null);
	// The drag runs on the UI thread and writes the panel offset directly, so it tracks the finger
	// frame for frame instead of hopping through the JS thread (which caused the flicker).
	const scrollTop = useSharedValue(1); // 1 while the content is scrolled to its very top
	const startedAtTop = useSharedValue(1);
	const finishDrag = (dy: number, vy: number) => {
		if (dy > CLOSE_DISTANCE || vy > CLOSE_VELOCITY) {
			flingV.set(Math.max(vy, 0));
			onCloseRef.current();
		} else settle(ty);
	};
	// The handle and title drag the same way: on the UI thread, straight into the panel offset. Down follows the finger, up only rubber-bands.
	const headerPan = usePanGesture({
		activeOffsetY: [-6, 6],
		failOffsetX: [-24, 24],
		onUpdate: (e) => {
			"worklet";
			ty.set(e.translationY >= 0 ? e.translationY : Math.max(e.translationY / 6, -14));
		},
		onDeactivate: (e) => {
			"worklet";
			scheduleOnRN(finishDrag, e.translationY, e.velocityY / 1000);
		},
	});
	const bodyPan = usePanGesture({
		activeOffsetY: 8, // only downward drags activate it; upward drags are plain scrolling
		failOffsetX: [-24, 24],
		simultaneousWith: scrollGesture ?? undefined,
		onBegin: () => {
			"worklet";
			startedAtTop.set(scrollTop.get());
		},
		onUpdate: (e) => {
			"worklet";
			if (startedAtTop.get() === 1) ty.set(Math.max(0, e.translationY));
		},
		onDeactivate: (e) => {
			"worklet";
			if (startedAtTop.get() === 1) scheduleOnRN(finishDrag, e.translationY, e.velocityY / 1000);
		},
	});

	// Mount on open; unmount only after the close animation has played.
	const [mounted, setMounted] = useState(visible);
	if (visible && !mounted) setMounted(true);
	// Keep the last content while the sheet is leaving.
	const [shown, setShown] = useState({ title, children, footer });
	if (visible && (shown.title !== title || shown.children !== children || shown.footer !== footer)) setShown({ title, children, footer });

	const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(() => {
		if (closeTimer.current) {
			clearTimeout(closeTimer.current);
			closeTimer.current = null;
		}
		if (visible) {
			scrollTop.set(1);
			ty.set(winH); // start fully below the screen, then slide in, so the first paint is never mid-way
			ty.set(withTiming(0, { duration: OPEN_MS, easing: OPEN_EASING }));
		} else {
			Keyboard.dismiss();
			// Slide only as far as the panel is tall, for a time that matches the distance left and the speed of the swipe.
			const target = panelH.get() || winH;
			const remaining = Math.max(target - ty.get(), 0);
			const v = flingV.get();
			flingV.set(0);
			const fling = v > 0.3;
			const duration = fling ? Math.min(Math.max((2 * remaining) / v, MIN_CLOSE_MS), CLOSE_MS + 60) : Math.max(CLOSE_MS * Math.min(remaining / target, 1), MIN_CLOSE_MS);
			ty.set(withTiming(target, { duration, easing: fling ? FLING_EASING : CLOSE_EASING }));
			closeTimer.current = setTimeout(() => setMounted(false), duration + 30);
		}
		return () => {
			if (closeTimer.current) clearTimeout(closeTimer.current);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [visible]);

	const scrimStyle = useAnimatedStyle(() => ({ opacity: interpolate(ty.get(), [0, panelH.get() || winH], [1, 0], "clamp") }));
	// With the keyboard open the nav-bar padding is hidden behind it, so it closes in step with the keyboard: no gap between the buttons and the keyboard.
	const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ty.get() }], paddingBottom: interpolate(kbOpenSV.get(), [0, 1], [bottomPad, spacing.s2]) }));

	if (!mounted) return null;

	return (
		<Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
			<GestureHandlerRootView style={{ flex: 1 }}>
				<KeyboardAvoidingView enabled={Platform.OS === "ios"} behavior="padding" keyboardVerticalOffset={bottomPad - 8} style={{ flex: 1, justifyContent: "flex-end", paddingTop: insets.top + 8 }}>
					<View ref={wrapRef} onLayout={onWrapLayout} pointerEvents="none" style={StyleSheet.absoluteFill} />
					<Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim }, scrimStyle]} />
					<Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
					<Animated.View
						onLayout={(e) => panelH.set(e.nativeEvent.layout.height)}
						style={[
							{ maxHeight: "100%", flexShrink: 1, backgroundColor: colors.surface, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, overflow: "hidden" },
							panelStyle,
						]}
					>
						<GestureDetector gesture={headerPan}>
						<View collapsable={false}>
							<View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginTop: 10, marginBottom: 4 }} />
							<View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingLeft: spacing.screenX, paddingRight: 4 }}>
								<AppText size="lg" weight="bold" style={{ flex: 1 }} numberOfLines={1}>{shown.title}</AppText>
								<Pressable onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" style={{ width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" }}>
									<Icon name="x" color={colors.text} />
								</Pressable>
							</View>
						</View>
						</GestureDetector>
						<View ref={bodyBox} style={{ flexShrink: 1 }}>
						<GestureDetector gesture={bodyPan}>
							<View style={{ flexShrink: 1 }}>
								<ScrollView
									ref={bodyScroll}
									onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER={setScrollGesture}
									keyboardShouldPersistTaps="handled"
									showsVerticalScrollIndicator
									overScrollMode="never"
									bounces={false}
									scrollEventThrottle={16}
									onScroll={(e) => {
											bodyOffset.current = e.nativeEvent.contentOffset.y;
											scrollTop.set(e.nativeEvent.contentOffset.y <= 0 ? 1 : 0);
										}}
									contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingTop: spacing.s3, paddingBottom: spacing.s4, gap: spacing.s3 }}
								>
									{shown.children}
								</ScrollView>
							</View>
						</GestureDetector>
						</View>
						{shown.footer ? (
							// Outside the scroll view, so the buttons never move while the content above them scrolls.
							<View style={{ paddingHorizontal: spacing.screenX, paddingTop: spacing.s3, paddingBottom: spacing.s1, gap: spacing.s2, borderTopWidth: 1, borderTopColor: colors.border }}>{shown.footer}</View>
						) : null}
					</Animated.View>
					<Animated.View pointerEvents="none" style={spacerStyle} />
					<Toast placement="top" />
				</KeyboardAvoidingView>
			</GestureHandlerRootView>
		</Modal>
	);
}
