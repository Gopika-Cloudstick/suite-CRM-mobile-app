import { Linking, Modal, Pressable, View } from "react-native";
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
}

export function CameraScanner({ visible, onClose, onScanned }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [perm, ask] = useCameraPermissions();

	return (
		<Modal visible={visible} animationType="slide" onRequestClose={onClose}>
			<View style={{ flex: 1, backgroundColor: colors.loginTop }}>
				{perm?.granted ? (
					<CameraView
						style={{ flex: 1 }}
						facing="back"
						barcodeScannerSettings={{ barcodeTypes: ["code128", "code39", "ean13", "ean8", "qr"] }}
						onBarcodeScanned={(r) => onScanned(r.data)}
					/>
				) : (
					<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
						<Icon name="scan" size={40} color={colors.white} />
						<AppText weight="bold" size="lg" align="center" style={{ color: colors.white }}>Camera access is needed to scan barcodes</AppText>
						<AppText align="center" style={{ color: colors.loginMuted }}>
							{perm && !perm.canAskAgain ? "Camera access was turned off. Enable it in Settings, or type the barcode instead." : "You can also type the barcode instead."}
						</AppText>
						{perm && !perm.canAskAgain ? <Button label="Open settings" onPress={() => Linking.openSettings()} /> : <Button label="Allow camera" onPress={() => ask()} />}
					</View>
				)}
				<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close scanner" style={{ position: "absolute", top: insets.top + 8, right: 16, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center" }}>
					<Icon name="x" color={colors.white} />
				</Pressable>
			</View>
		</Modal>
	);
}
