import { usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

const COMMIT_DISTANCE = 48;
const COMMIT_VELOCITY = 600;

// A sideways swipe on a fixed top strip (the queue tabs / search) that jumps straight to another main section.
// The strip sits above the pager, so this never competes with the page swipes underneath: swiping the lists still
// moves one queue at a time. It gives way at once to vertical movement and to taps.
export function useSectionSwipe(onLeft?: () => void, onRight?: () => void) {
	return usePanGesture({
		activeOffsetX: [-12, 12],
		failOffsetY: [-12, 12],
		onDeactivate: (e) => {
			"worklet";
			if (onLeft && (e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY)) scheduleOnRN(onLeft);
			else if (onRight && (e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY)) scheduleOnRN(onRight);
		}
	});
}
