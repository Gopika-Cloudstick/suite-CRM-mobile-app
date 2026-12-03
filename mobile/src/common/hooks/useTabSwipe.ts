import { useEffect } from "react";
import { yieldToTable } from "@/common/utils/tableTouch";
import { usePanGesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

// Swipe anywhere on a screen to move to the next / previous tab of its tab control (Segmented): swipe left for
// the next tab, right for the previous one. Pass the result to <Screen swipe={...}>. Vertical movement is given
// up at once so the page still scrolls, and at the first / last tab nothing happens.
const COMMIT_DISTANCE = 56;
const COMMIT_VELOCITY = 600;

export function useTabSwipe(keys: string[], value: string, onChange: (key: string) => void) {
	const index = Math.max(0, keys.indexOf(value));
	const cur = useSharedValue(index);
	const count = useSharedValue(keys.length);
	useEffect(() => {
		cur.set(index);
		count.set(keys.length);
	}, [index, keys.length, cur, count]);

	// Resolves the key from the latest `keys` on the JS side, so the gesture never holds a stale list.
	const go = (to: number) => { const k = keys[to]; if (k !== undefined) onChange(k); };

	const gesture = usePanGesture({
		activeOffsetX: [-14, 14],
		failOffsetY: [-12, 12],
		onTouchesMove: yieldToTable,
		onDeactivate: (e) => {
			"worklet";
			const i = cur.get();
			const left = e.translationX < -COMMIT_DISTANCE || e.velocityX < -COMMIT_VELOCITY;
			const right = e.translationX > COMMIT_DISTANCE || e.velocityX > COMMIT_VELOCITY;
			if (left && i < count.get() - 1) scheduleOnRN(go, i + 1);
			else if (right && i > 0) scheduleOnRN(go, i - 1);
		}
	});
	return { gesture };
}
