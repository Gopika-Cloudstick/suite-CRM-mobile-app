import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { clearToast, useToastStore } from "@/common/utils/toast";

export function Toast() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const message = useToastStore();
	const [opacity] = useState(() => new Animated.Value(0));

	useEffect(() => {
		if (!message) return;
		Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
		const t = setTimeout(() => {
			Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => clearToast(message));
		}, 2200);
		return () => clearTimeout(t);
	}, [message, opacity]);

	if (!message) return null;
	return (
		<View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 100, alignItems: "center", zIndex: 100, elevation: 100 }}>
			<Animated.View style={{ opacity, backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 11, borderRadius: radius.pill, maxWidth: "88%" }}>
				<AppText size="md" weight="semibold" align="center" style={{ color: colors.onPrimary }}>{message}</AppText>
			</Animated.View>
		</View>
	);
}
