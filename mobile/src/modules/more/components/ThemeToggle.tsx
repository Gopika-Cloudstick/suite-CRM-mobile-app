import { useEffect, useState } from "react";
import { Animated, Easing, Pressable } from "react-native";

import { useTheme } from "@/common/theme/ThemeProvider";

const W = 52;
const H = 32;
const PAD = 3;
const THUMB = H - PAD * 2;

// An on/off switch drawn by the app instead of the native one, so it is exactly the same size, shape and position on iOS and
// Android (the native switch has its own size and inner margins on each platform, which made it sit differently from the
// "Change" links above it). Fixed 52 x 32, the thumb slides on the native thread.
export function ThemeToggle({ value, onChange, label }: { value: boolean; onChange: (next: boolean) => void; label: string }) {
	const { colors } = useTheme();
	const [pos] = useState(() => new Animated.Value(value ? 1 : 0));
	useEffect(() => {
		Animated.timing(pos, { toValue: value ? 1 : 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
	}, [value, pos]);
	return (
		<Pressable
			accessibilityRole="switch"
			accessibilityLabel={label}
			accessibilityState={{ checked: value }}
			onPress={() => onChange(!value)}
			hitSlop={8}
			style={{ width: W, height: H, borderRadius: H / 2, backgroundColor: value ? colors.primary : colors.border, justifyContent: "center" }}
		>
			<Animated.View
				pointerEvents="none"
				style={{
					position: "absolute",
					left: PAD,
					width: THUMB,
					height: THUMB,
					borderRadius: THUMB / 2,
					backgroundColor: "#ffffff",
					shadowColor: "#000",
					shadowOpacity: 0.25,
					shadowRadius: 2,
					shadowOffset: { width: 0, height: 1 },
					elevation: 2,
					transform: [{ translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, W - PAD * 2 - THUMB] }) }]
				}}
			/>
		</Pressable>
	);
}
