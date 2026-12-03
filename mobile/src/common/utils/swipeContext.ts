import { createContext, useContext } from "react";
import type { usePanGesture } from "react-native-gesture-handler";

// The sideways tab-swipe gesture of the screen a component sits in (see Screen's `swipe`). A sideways-scrolling strip or table
// passes it as `block`, so the screen's swipe waits for the strip: dragging on it scrolls it, never switches tab.
export const SwipeGestureContext = createContext<ReturnType<typeof usePanGesture> | null>(null);

export const useScreenSwipe = () => useContext(SwipeGestureContext);
