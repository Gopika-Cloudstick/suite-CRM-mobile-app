import { Pressable } from "react-native";

import { GradientFill } from "./Gradient";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes } from "@/common/theme/tokens";

interface Props {
	icon: IconName;
	label: string;
	onPress: () => void;
}

// An icon action on the dark screen header: no box, light icon, full 44pt touch area. Its right edge sits
// on the same line as the header's other icons (the bell), so every screen's header lines up.
export function HeaderAction({ icon, label, onPress }: Props) {
	const { colors, gradients } = useTheme();
	// The "+" (add / new) is the screen's main action: a filled blue circle. Other header icons stay quiet.
	const add = icon === "plus";
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={label}
			hitSlop={6}
			style={({ pressed }) => ({ width: add ? 36 : sizes.control, height: add ? 36 : sizes.control, marginHorizontal: add ? 4 : 0, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: add ? colors.accent : pressed ? colors.surface2 : "transparent", opacity: add && pressed ? 0.85 : 1 })}
		>
			{add ? <GradientFill colors={gradients.primary} radius={18} /> : null}
			<Icon name={icon} size={add ? 20 : 18} color={add ? colors.white : colors.muted} />
		</Pressable>
	);
}
