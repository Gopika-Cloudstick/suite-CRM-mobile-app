import { useCallback, useEffect, useRef } from "react";
import { usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

const COMMIT_DISTANCE = 48;
const COMMIT_VELOCITY = 600;

// A sideways swipe on a fixed top strip (the queue tabs / search) that jumps straight to another main section.
// The strip sits above the pager, so this never competes with the page swipes underneath: swiping the lists still
// moves one queue at a time. It gives way at once to vertical movement and to taps.
export function useSectionSwipe(onLeft?: () => void, onRight?: () => void) {
	// The gesture is built once and calls the newest callbacks through these. A new callback on every render re-attached the gesture,
	// and a re-render between finger-down and finger-up (queue counts change as data syncs) cancelled the tap on the strip below it.
	const left = useRef(onLeft);
	const right = useRef(onRight);
	useEffect(() => { left.current = onLeft; right.current = onRight; });
	const goLeft = useCallback(() => left.current?.(), []);
	const goRight = useCallback(() => right.current?.(), []);
	const hasLeft = !!onLeft;
	const hasRight = !!onRight;
	return usePanGesture({
		activeOffsetX: [-28, 28],
		failOffsetY: [-12, 12],
		onDeactivate: (e) => {
			"worklet";
			if (hasLeft && (e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY)) scheduleOnRN(goLeft);
			else if (hasRight && (e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY)) scheduleOnRN(goRight);
		}
	});
}
