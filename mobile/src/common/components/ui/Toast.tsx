import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "./AppText";
import { GradientFill } from "./Gradient";
import { useKeyboardOpen } from "@/common/hooks/useKeyboardReveal";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { clearToast, useToastStore } from "@/common/utils/toast";

// "bottom" (screens): above the tab bar, or just above the keyboard while it is open (the screen already shrinks to sit over it).
// "top" (sheets): at the top edge, where neither the sheet's own content nor the keyboard can cover it.
export function Toast({ placement = "bottom" }: { placement?: "bottom" | "top" }) {
	const { colors, gradients } = useTheme();
	const insets = useSafeAreaInsets();
	const keyboardOpen = useKeyboardOpen();
	const message = useToastStore();
	const [opacity] = useState(() => new Animated.Value(0));

	useEffect(() => {
		if (!message) return;
		Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
		const t = setTimeout(() => {
			Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => clearToast(message));
		}, 2200 + (message.split("\n").length - 1) * 900);
		return () => clearTimeout(t);
	}, [message, opacity]);

	if (!message) return null;
	const lines = message.split("\n").length;
	const shape = lines > 1 ? radius.lg : radius.pill;
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, ...(placement === "top" ? { top: insets.top + 12 } : { bottom: keyboardOpen ? 16 : insets.bottom + 100 }), alignItems: "center", zIndex: 100, elevation: 100 }}>
			<Animated.View style={{ opacity, backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 11, borderRadius: shape, maxWidth: "88%", overflow: "hidden" }}>
				<GradientFill colors={gradients.primary} radius={shape} />
				<AppText size="md" weight="semibold" align={lines > 1 ? "left" : "center"} style={{ color: colors.onPrimary }}>{message}</AppText>
			</Animated.View>
		</View>
	);
}
