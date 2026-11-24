import { useCallback, useRef } from "react";
import { Animated, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

export const tabBarHidden = new Animated.Value(0);

const animate = (to: number) => Animated.timing(tabBarHidden, { toValue: to, duration: 220, useNativeDriver: true }).start();

export const showTabBar = () => animate(0);

export function useTabBarScroll(enabled: boolean) {
	const last = useRef(0);
	const hidden = useRef(false);
	return useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
		if (!enabled) return;
		const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
		const y = contentOffset.y;
		if (y < 0 || y + layoutMeasurement.height > contentSize.height) { last.current = y; return; }
		const dy = y - last.current;
		last.current = y;
		if (Math.abs(dy) < 6) return;
		const hide = dy > 0 && y > 60;
		if (hide === hidden.current && !(dy < 0 && hidden.current)) return;
		hidden.current = hide;
		animate(hide ? 1 : 0);
	}, [enabled]);
}
