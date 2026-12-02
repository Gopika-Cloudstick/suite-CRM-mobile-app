import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Icon } from "@/common/components/ui/Icon";
import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	visible: boolean;
	onClose: () => void;
	onScanned: (code: string) => void;
	/** Shown over the camera, for example "No product found" after a scan that matched nothing. The scanner stays open. */
	message?: string;
}

const TYPES = ["code128", "code39", "code93", "ean13", "ean8", "upc_a", "upc_e", "itf14", "codabar", "qr", "datamatrix", "pdf417"] as const;
const REPEAT_MS = 2000;

// Full-screen barcode scanner: it asks for the camera by itself, ignores the same code read many times a second,
// has a torch, and lets the barcode be typed when the camera cannot read it.
export function CameraScanner({ visible, onClose, onScanned, message }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [perm, ask] = useCameraPermissions();
	const [torch, setTorch] = useState(false);
	const [typed, setTyped] = useState("");
	const last = useRef({ code: "", at: 0 });
	const asked = useRef(false);

	// Ask once as the scanner opens, so there is no extra "Allow camera" tap on the first use.
	useEffect(() => {
		if (visible && perm && !perm.granted && perm.canAskAgain && !asked.current) {
			asked.current = true;
			void ask();
		}
	}, [visible, perm, ask]);

	const handle = (raw: string) => {
		const code = raw.trim();
		if (!code) return;
		const now = Date.now();
		if (last.current.code === code && now - last.current.at < REPEAT_MS) return;
		last.current = { code, at: now };
		onScanned(code);
	};

	const round = { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" } as const;
	const corner = { position: "absolute", width: 36, height: 36, borderColor: "#ffffff" } as const;

	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent onShow={() => { last.current = { code: "", at: 0 }; setTyped(""); setTorch(false); }}>
			<View style={{ flex: 1, backgroundColor: "#0b1220" }}>
				{perm?.granted ? (
					<CameraView
						style={{ flex: 1 }}
						facing="back"
						enableTorch={torch}
						barcodeScannerSettings={{ barcodeTypes: [...TYPES] }}
						onBarcodeScanned={(r) => handle(r.data)}
					/>
				) : (
					<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
						<Icon name="scan" size={40} color="#ffffff" />
						<AppText weight="bold" size="lg" align="center" style={{ color: "#ffffff" }}>Camera access is needed to scan barcodes</AppText>
						<AppText align="center" style={{ color: colors.loginMuted }}>
							{perm && !perm.canAskAgain ? "Camera access was turned off. Enable it in Settings, or type the barcode below." : "You can also type the barcode below."}
						</AppText>
						{perm && !perm.canAskAgain ? <Button label="Open settings" onPress={() => Linking.openSettings()} /> : <Button label="Allow camera" onPress={() => void ask()} />}
					</View>
				)}

				{perm?.granted ? (
					<View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
						<View style={{ width: 270, height: 190 }}>
							<View style={{ ...corner, top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 18 }} />
							<View style={{ ...corner, top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 18 }} />
							<View style={{ ...corner, bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 18 }} />
							<View style={{ ...corner, bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 18 }} />
						</View>
						<AppText size="md" weight="semibold" style={{ color: "#ffffff", marginTop: 18 }}>Point the camera at a barcode</AppText>
					</View>
				) : null}

				<View style={{ position: "absolute", top: insets.top + 8, left: 16, right: 16, flexDirection: "row", justifyContent: "space-between" }}>
					{perm?.granted ? (
						<Pressable onPress={() => setTorch((t) => !t)} accessibilityRole="button" accessibilityLabel={torch ? "Turn torch off" : "Turn torch on"} style={[round, torch && { backgroundColor: "#ffffff" }]}>
							<Icon name="bolt" color={torch ? "#0b1220" : "#ffffff"} />
						</Pressable>
					) : <View />}
					<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close scanner" style={round}>
						<Icon name="x" color="#ffffff" />
					</Pressable>
				</View>

				<KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: insets.bottom + 16, gap: 10 }}>
					{message ? (
						<View style={{ alignSelf: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: "#ffffff" }}>
							<AppText size="md" weight="semibold" align="center" style={{ color: "#0b1220" }}>{message}</AppText>
						</View>
					) : null}
					<View style={{ flexDirection: "row", gap: 8, padding: 8, borderRadius: 18, backgroundColor: "rgba(0,0,0,0.55)" }}>
						<TextInput
							value={typed}
							onChangeText={setTyped}
							placeholder="Or type the barcode"
							placeholderTextColor="rgba(255,255,255,0.6)"
							autoCapitalize="characters"
							autoCorrect={false}
							returnKeyType="go"
							onSubmitEditing={() => { handle(typed); }}
							style={{ flex: 1, minHeight: 44, paddingHorizontal: 12, color: "#ffffff", fontSize: 15 }}
						/>
						<Button label="Go" disabled={!typed.trim()} onPress={() => handle(typed)} />
					</View>
				</KeyboardAvoidingView>
			</View>
		</Modal>
	);
}
