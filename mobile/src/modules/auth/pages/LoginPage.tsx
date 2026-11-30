import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { loginWithServer } from "@/common/api/auth";

export default function LoginPage() {
	const { colors, dark } = useTheme();
	const insets = useSafeAreaInsets();
	// Demo build: the form always opens filled in as the Super Admin. To sign in as someone else, sign out and type their email and password.
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	// The server checks the email and password, and answers with who you are and what you may do.
	const submit = async () => {
		if (busy) return;
		if (!email.trim() || !password) return setError("Enter your email and password");
		setBusy(true);
		setError("");
		try {
			await loginWithServer(email, password);
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not sign in");
		} finally {
			setBusy(false);
		}
	};

	const input = { height: sizes.control + 4, borderWidth: 1, borderColor: error ? colors.danger : colors.border, paddingVertical: 0, textAlignVertical: "center" as const, backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.s3, color: colors.text, fontSize: 15 };

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
			<ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.s6, paddingBottom: insets.bottom + spacing.s6 }]}>
				<View style={styles.form}>
					<Image source={require("../../../../assets/images/logo.png")} style={[styles.logo, { tintColor: dark ? colors.text : undefined }]} resizeMode="contain" accessibilityLabel="Urban Club" />
					<AppText color="muted" align="center">Sign in to continue</AppText>
					<View style={{ gap: 8 }}>
						<TextInput value={email} onChangeText={(v) => { setEmail(v); setError(""); }} placeholder="Email" placeholderTextColor={colors.muted} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="username" accessibilityLabel="Email" style={input} />
						<TextInput value={password} onChangeText={(v) => { setPassword(v); setError(""); }} placeholder="Password" placeholderTextColor={colors.muted} secureTextEntry textContentType="password" accessibilityLabel="Password" style={input} onSubmitEditing={submit} returnKeyType="go" />
						{error ? <AppText size="sm" color="danger" accessibilityRole="alert">{error}</AppText> : null}
					</View>
					<Button label="Sign in" block control loading={busy} onPress={submit} />
					<AppText size="sm" color="muted" align="center">Forgot your password? Ask your manager to reset it from Staff.</AppText>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: spacing.s5 },
	logo: { width: 180, height: 69, alignSelf: "center" },
	form: { alignSelf: "center", width: "100%", maxWidth: 420, gap: spacing.s4 }
});
