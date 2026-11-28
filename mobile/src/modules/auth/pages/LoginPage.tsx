import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { signIn } from "@/modules/settings/store/settingsSlice";

export default function LoginPage() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const dispatch = useAppDispatch();
	// Demo build: the form always opens filled in as the Super Admin. To sign in as someone else, sign out and type their email and password.
	const [email, setEmail] = useState("admin@urbanclub.in");
	const [password, setPassword] = useState("password123");
	const [error, setError] = useState("");
	const staff = useAppSelector((st) => st.staff.staff);
	const roles = useAppSelector((st) => st.staff.roles);

	// Demo build: credentials are checked against the staff list, so a changed or reset password takes effect.
	const submit = () => {
		const me = staff.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
		if (!me || me.password !== password) return setError("Incorrect email or password");
		if (!me.active) return setError("This account is inactive. Contact your manager");
		// A role that has been switched off blocks everyone who has it from signing in.
		if (!roles.find((r) => r.name === me.role)?.active) return setError("The role of this account is inactive. Contact your manager");
		setError("");
		dispatch(signIn({ userId: me.id, name: me.name, branch: me.branch }));
	};

	const input = { height: sizes.control + 4, borderWidth: 1, borderColor: error ? colors.danger : colors.border, paddingVertical: 0, textAlignVertical: "center" as const, backgroundColor: colors.surface2, borderRadius: radius.md, paddingHorizontal: spacing.s3, color: colors.text, fontSize: 15 };

	return (
		<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: colors.loginBottom }}>
			<ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.content}>
				<View style={[styles.brand, { paddingTop: insets.top + spacing.s6 }]}>
					<Image source={require("../../../../assets/images/logo.png")} style={[styles.logo, { tintColor: colors.white }]} resizeMode="contain" accessibilityLabel="Urban Club" />
				</View>
				<View style={[styles.panel, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.s6 }]}>
					<View style={styles.form}>
						<View style={{ gap: 4 }}>
							<AppText size="display" weight="bold">Sign in</AppText>
							<AppText color="muted">Welcome back. Please sign in to continue.</AppText>
						</View>
						<View style={{ gap: 6 }}>
							<AppText size="sm" weight="semibold" color="muted">Email</AppText>
							<TextInput value={email} onChangeText={(v) => { setEmail(v); setError(""); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="username" accessibilityLabel="Email" style={input} />
						</View>
						<View style={{ gap: 6 }}>
							<AppText size="sm" weight="semibold" color="muted">Password</AppText>
							<TextInput value={password} onChangeText={(v) => { setPassword(v); setError(""); }} secureTextEntry textContentType="password" accessibilityLabel="Password" style={input} onSubmitEditing={submit} returnKeyType="go" />
							{error ? <AppText size="sm" color="danger" accessibilityRole="alert">{error}</AppText> : null}
						</View>
						<Button label="Sign in" block onPress={submit} />
						<AppText size="sm" color="muted">Forgot your password? Ask your manager to reset it from Staff.</AppText>
					</View>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	content: { flexGrow: 1 },
	// Any spare height of a tall screen goes to the logo area. The panel is only as tall as its form, so there is no empty
	// block above "Sign in" and the form sits right under the curve.
	brand: { flexGrow: 1, flexShrink: 0, minHeight: 200, alignItems: "center", justifyContent: "center", paddingBottom: spacing.s6 },
	logo: { width: 220, height: 84 },
	panel: { flexGrow: 0, flexShrink: 0, borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, paddingTop: spacing.s6, paddingHorizontal: spacing.s5 },
	form: { alignSelf: "center", width: "100%", maxWidth: 420, gap: spacing.s4 }
});
