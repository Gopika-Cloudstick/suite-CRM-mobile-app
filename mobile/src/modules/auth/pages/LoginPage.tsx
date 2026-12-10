import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Image, Keyboard, KeyboardAvoidingView, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Icon } from "@/common/components/ui/Icon";
import { revealFocusedInput, useKeyboardOpen, useKeyboardReveal, type ViewRef } from "@/common/hooks/useKeyboardReveal";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius, sizes, spacing } from "@/common/theme/tokens";
import { loginWithServer } from "@/common/api/auth";

export default function LoginPage() {
	const { colors, dark } = useTheme();
	const insets = useSafeAreaInsets();
	// With the keyboard up the form sits right above it (a small gap) instead of floating in the middle of what is left.
	const keyboardOpen = useKeyboardOpen();
	// The move of the form follows the keyboard's own animation, instead of jumping from the middle to the bottom.
	useEffect(() => {
		if (Platform.OS !== "ios") return;
		const move = (e: { duration?: number }) => LayoutAnimation.configureNext({ duration: e.duration || 250, update: { type: "keyboard" } });
		const a = Keyboard.addListener("keyboardWillShow", move);
		const b = Keyboard.addListener("keyboardWillHide", move);
		return () => { a.remove(); b.remove(); };
	}, []);
	// Scroll the field being typed in above the keyboard.
	const box = useRef<ViewRef>(null);
	const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
	const offset = useRef(0);
	useKeyboardReveal(box, (dy) => scroll.current?.scrollTo({ y: Math.max(0, offset.current + dy), animated: true }));
	// Demo build: the form always opens filled in as the Super Admin. To sign in as someone else, sign out and type their email and password.
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const [showPassword, setShowPassword] = useState(false);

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
		<KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
			<View ref={box} style={{ flex: 1 }}>
			<ScrollView ref={scroll} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={[styles.content, keyboardOpen ? { justifyContent: "flex-end", paddingTop: insets.top + spacing.s4, paddingBottom: spacing.s3 } : { paddingTop: insets.top + spacing.s6, paddingBottom: insets.bottom + spacing.s6 }]}>
				<View style={styles.form}>
					<View style={styles.brand} accessible accessibilityRole="image" accessibilityLabel="Urban Club">
						<Image source={require("../../../../assets/images/logo-mark.png")} style={[styles.mark, { tintColor: dark ? colors.text : undefined }]} resizeMode="contain" />
						<Image source={require("../../../../assets/images/logo-text.png")} style={[styles.wordmark, { tintColor: dark ? colors.text : undefined }]} resizeMode="contain" />
					</View>
					<AppText color="muted" align="center">Sign in to continue</AppText>
					<View style={{ gap: 8 }}>
						<TextInput value={email} onChangeText={(v) => { setEmail(v); setError(""); }} placeholder="Email" onFocus={revealFocusedInput} placeholderTextColor={colors.muted} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="username" accessibilityLabel="Email" style={input} />
						<View>
							<TextInput value={password} onChangeText={(v) => { setPassword(v); setError(""); }} placeholder="Password" onFocus={revealFocusedInput} placeholderTextColor={colors.muted} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} textContentType="password" accessibilityLabel="Password" style={[input, { paddingRight: 48 }]} onSubmitEditing={submit} returnKeyType="go" />
							<Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={styles.eye}>
								<Icon name={showPassword ? "eyeOff" : "eye"} size={20} color={colors.muted} />
							</Pressable>
						</View>
						{error ? <AppText size="sm" color="danger" accessibilityRole="alert">{error}</AppText> : null}
					</View>
					<Button label="Sign in" block control loading={busy} onPress={submit} />
					<AppText size="sm" color="muted" align="center">Forgot your password? Ask your manager to reset it from Staff.</AppText>
				</View>
			</ScrollView>
			</View>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: spacing.s5 },
	eye: { position: "absolute", right: 0, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },
	brand: { alignItems: "center", gap: 12 },
	mark: { width: 80, height: 81 },
	wordmark: { width: 150, height: 29 },
	form: { alignSelf: "center", width: "100%", maxWidth: 420, gap: spacing.s4 }
});
