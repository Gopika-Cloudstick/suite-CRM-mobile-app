import { View } from "react-native";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { soft, toneOf } from "@/common/theme/tones";
import { GradientFill } from "./Gradient";
import { initials } from "@/common/utils/format";

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
	const { dark } = useTheme();
	const tone = toneOf(name, dark);
	return (
		<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tone.bg, alignItems: "center", justifyContent: "center" }}>
			<GradientFill colors={soft(tone.bg, dark)} radius={size / 2} />
			<AppText weight="bold" style={{ color: tone.fg, fontSize: size * 0.35 }}>{initials(name)}</AppText>
		</View>
	);
}
