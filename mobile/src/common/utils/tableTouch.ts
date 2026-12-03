import { makeMutable } from "react-native-reanimated";
import { GestureStateManager, type GestureTouchEvent } from "react-native-gesture-handler";

// 1 while a finger is down on a scrollable table. The screen's sideways tab-swipe gestures read it and give way,
// so dragging across a table scrolls the table instead of switching tab.
export const tableTouch = makeMutable(0);

// Pass as `onTouchesMove` to a tab-swipe pan gesture.
export const yieldToTable = (e: GestureTouchEvent) => {
	"worklet";
	if (tableTouch.get() === 1) GestureStateManager.fail(e.handlerTag);
};
