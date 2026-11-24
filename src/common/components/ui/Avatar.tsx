import { View } from "react-native";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";
import { initials } from "@/common/utils/format";

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
	const { colors } = useTheme();
	return (
		<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" }}>
			<AppText weight="bold" style={{ color: colors.primary, fontSize: size * 0.35 }}>{initials(name)}</AppText>
		</View>
	);
}
