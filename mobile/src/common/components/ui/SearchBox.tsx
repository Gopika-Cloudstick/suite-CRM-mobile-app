import { Keyboard, Pressable, TextInput, View } from "react-native";

import { Icon } from "./Icon";
import { revealFocusedInput } from "@/common/hooks/useKeyboardReveal";
import { useTheme } from "@/common/theme/ThemeProvider";
import { shadow } from "@/common/theme/shadows";
import { radius, sizes, spacing } from "@/common/theme/tokens";

interface Props {
	value: string;
	onChangeText: (v: string) => void;
	placeholder: string;
	flat?: boolean;
}

// An X inside a search field: appears once there is text, clears it and puts the full list back.
export function SearchCancel({ value, onClear }: { value: string; onClear: () => void }) {
	const { colors } = useTheme();
	if (!value) return null;
	return (
		<Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.border }}>
			<Icon name="x" size={14} color={colors.text} />
		</Pressable>
	);
}

export function SearchBox({ value, onChangeText, placeholder, flat }: Props) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.s3, minHeight: sizes.control, marginBottom: flat ? 0 : spacing.s3, flex: flat ? 1 : undefined, ...shadow("sm") }}>
			<Icon name="search" size={16} color={colors.muted} />
			<TextInput
				value={value}
				onChangeText={onChangeText}
				onFocus={revealFocusedInput}
				placeholder={placeholder}
				placeholderTextColor={colors.muted}
				style={{ flex: 1, minWidth: 0, minHeight: sizes.control - 2, paddingVertical: 0, color: colors.text, fontSize: 13, textAlignVertical: "center" }} multiline={false} allowFontScaling={false}
				numberOfLines={1}
				autoCorrect={false}
				returnKeyType="search"
			/>
			<SearchCancel value={value} onClear={() => { onChangeText(""); Keyboard.dismiss(); }} />
		</View>
	);
}
