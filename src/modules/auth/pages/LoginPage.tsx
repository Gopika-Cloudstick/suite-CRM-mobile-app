import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { useAppDispatch } from "@/store/hooks";
import { signIn } from "@/modules/settings/store/settingsSlice";

export default function LoginPage() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const dispatch = useAppDispatch();
	const [email, setEmail] = useState("karan@urbanclub.in");
	const [password, setPassword] = useState("password123");

	const input = { minHeight: sizes.control, borderWidth: 1, borderColor: colors.white + "2e", backgroundColor: colors.white + "14", borderRadius: radius.md, paddingHorizontal: spacing.s3, color: colors.white, fontSize: 14 };

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.loginBottom }}>
			<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.s6, paddingBottom: insets.bottom + spacing.s6 }]}>
				<View style={styles.brand}>
					<Image source={require("../../../../assets/images/logo.png")} style={[styles.logo, { tintColor: colors.white }]} resizeMode="contain" accessibilityLabel="Urban Club" />
					<AppText align="center" style={{ color: colors.loginMuted }}>Rental shop manager. Sign in to continue.</AppText>
				</View>
				<View style={[styles.form, { gap: spacing.s3 }]}>
					<View style={{ gap: 6 }}>
						<AppText size="sm" weight="semibold" style={{ color: colors.loginMuted }}>Email</AppText>
						<TextInput value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="username" accessibilityLabel="Email" style={input} />
					</View>
					<View style={{ gap: 6 }}>
						<AppText size="sm" weight="semibold" style={{ color: colors.loginMuted }}>Password</AppText>
						<TextInput value={password} onChangeText={setPassword} secureTextEntry textContentType="password" accessibilityLabel="Password" style={input} onSubmitEditing={() => dispatch(signIn())} returnKeyType="go" />
					</View>
					<Button label="Sign in" block onPress={() => dispatch(signIn())} />
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	content: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: spacing.s5, gap: spacing.s6 },
	brand: { alignItems: "center", gap: spacing.s3 },
	logo: { width: 220, height: 84 },
	form: { width: "100%", maxWidth: 420 }
});
