import { useEffect, type ReactNode } from "react";
import { yieldToTable } from "@/common/utils/tableTouch";
import { useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

// Lets the content under a tab control (Segmented) be swiped sideways to change tab. The content follows the
// finger, slides out, and the next tab's content slides in from the opposite side. Vertical movement is given
// up at once, so the page still scrolls normally; at the first / last tab the content only gives a little.
const COMMIT_DISTANCE = 56;
const COMMIT_VELOCITY = 600;
const OUT_MS = 130;
const IN_MS = 190;

interface Props {
	keys: string[];
	value: string;
	onChange: (key: string) => void;
	children: ReactNode;
}

export function SwipePanel({ keys, value, onChange, children }: Props) {
	const { width } = useWindowDimensions();
	const index = Math.max(0, keys.indexOf(value));
	const x = useSharedValue(0);
	// While the old tab has slid out and the new tab's content is not on screen yet, the panel is hidden, so the old content
	// never flashes back in from the other side. `from` is the side the new content enters from.
	const hold = useSharedValue(0);
	const from = useSharedValue(0);
	// The gesture runs on the UI thread, so what it needs is mirrored into shared values.
	const cur = useSharedValue(index);
	const count = useSharedValue(keys.length);
	const span = useSharedValue(width);
	useEffect(() => {
		cur.set(index);
		count.set(keys.length);
		span.set(width);
	}, [index, keys.length, width, cur, count, span]);

	const go = (to: number) => onChange(keys[to]);

	// The new tab is on screen: put it just off to its side, show it and slide it in.
	useEffect(() => {
		if (hold.get() !== 1) return;
		x.set(from.get() * span.get() * 0.4);
		hold.set(0);
		x.set(withTiming(0, { duration: IN_MS, easing: Easing.out(Easing.cubic) }));
	}, [index, hold, x, from, span]);

	const gesture = usePanGesture({
		activeOffsetX: [-10, 10],
		failOffsetY: [-12, 12],
		onTouchesMove: yieldToTable,
		onUpdate: (e) => {
			"worklet";
			const dx = e.translationX;
			const blocked = dx > 0 ? cur.get() === 0 : cur.get() === count.get() - 1;
			x.set(blocked ? dx / 6 : dx);
		},
		onDeactivate: (e) => {
			"worklet";
			const i = cur.get();
			const left = e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY;
			const right = e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY;
			const to = left && i < count.get() - 1 ? i + 1 : right && i > 0 ? i - 1 : i;
			if (to === i) {
				x.set(withTiming(0, { duration: IN_MS, easing: Easing.out(Easing.cubic) }));
				return;
			}
			const dir = to > i ? 1 : -1;
			x.set(withTiming(-dir * span.get(), { duration: OUT_MS, easing: Easing.in(Easing.quad) }, (done) => {
				"worklet";
				if (!done) return;
				from.set(dir);
				hold.set(1);
				scheduleOnRN(go, to);
			}));
		}
	});

	const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], opacity: hold.get() === 1 ? 0 : 1 - Math.min(Math.abs(x.get()) / span.get(), 1) * 0.6 }));

	return (
		// The clip keeps the sliding content inside its own card instead of drawing over the cards around it.
		<View style={{ overflow: "hidden" }}>
			<GestureDetector gesture={gesture}>
				<Animated.View style={[{ minHeight: 120 }, style]}>{children}</Animated.View>
			</GestureDetector>
		</View>
	);
}
