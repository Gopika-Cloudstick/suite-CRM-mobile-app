import { useEffect } from "react";
import { yieldToTable } from "@/common/utils/tableTouch";
import { useWindowDimensions } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";
import { useAnimatedStyle, useSharedValue, withTiming, Easing } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

// A real pager for the pages behind a tab control (Pending / Delivered / Overdue / Returned ...).
//
// The pages sit side by side in one row and `paneStyle` slides that row, so while you drag, the next page
// is already arriving beside the current one. Only the row moves: the tab control, search and any notice
// above it stay where they are.
//
// The screen using this sits inside the app's main pager (Home / Bookings / Rentals / Customers). Two pagers
// reacting to the same finger is a race, so there is none: while this screen is in front the main pager's
// own swipe is switched off, and THIS gesture handles every sideways swipe:
//  - within the pages it follows the finger and settles on the next / previous page;
//  - past the first or last page (a swipe right on the first, a swipe left on the last) it springs back and
//    calls `onEdge`, which moves to the neighbouring main tab, as if the main pager had been swiped;
//  - it gives way at once to vertical movement, so scrolling the list is never blocked.
const COMMIT_DISTANCE = 56;
const COMMIT_VELOCITY = 600;
const SLIDE_MS = 240;
const SLIDE_EASING = Easing.out(Easing.cubic);

export function useSwipeTabs(index: number, count: number, onChange: (next: number) => void, onEdge?: (dir: -1 | 1) => void) {
	const { width } = useWindowDimensions();
	const x = useSharedValue(-index * width); // horizontal offset of the row of pages
	// The gesture's callbacks run on the UI thread and keep the values they were created with, so the current
	// page and width are mirrored into shared values they read at the moment of each touch.
	const cur = useSharedValue(index);
	const span = useSharedValue(width);
	const goal = useSharedValue(index); // the page the row is heading to

	// Follows the page chosen from anywhere else too (tapping a tab, a link): slide to it.
	useEffect(() => {
		cur.set(index);
		span.set(width);
		if (goal.get() !== index || Math.abs(x.get() + index * width) > 0.5) {
			goal.set(index);
			x.set(withTiming(-index * width, { duration: SLIDE_MS, easing: SLIDE_EASING }));
		}
	}, [index, width, cur, span, goal, x]);

	const gesture = usePanGesture({
		activeOffsetX: [-6, 6],
		failOffsetY: [-12, 12],
		onTouchesMove: yieldToTable,
		onUpdate: (e) => {
			"worklet";
			const i = cur.get();
			const dx = e.translationX;
			const blocked = dx > 0 ? i === 0 : i === count - 1;
			// Past the first / last page the row gives only a little, heavily damped, then hands over on release.
			x.set(-i * span.get() + (blocked ? dx / 5 : dx));
		},
		onDeactivate: (e) => {
			"worklet";
			const i = cur.get();
			const left = e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY;
			const right = e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY;
			let target = i;
			if (left && i < count - 1) target = i + 1;
			else if (right && i > 0) target = i - 1;
			goal.set(target);
			x.set(withTiming(-target * span.get(), { duration: SLIDE_MS, easing: SLIDE_EASING }));
			if (target !== i) scheduleOnRN(onChange, target);
			else if (left || right) scheduleOnRN(onEdge ?? noop, left ? 1 : -1);
		},
	});

	const paneStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
	return { gesture, paneStyle, width };
}

function noop() {}
