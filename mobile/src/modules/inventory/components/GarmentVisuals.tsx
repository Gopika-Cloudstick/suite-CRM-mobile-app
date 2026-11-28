import { useMemo, useState } from "react";
import { Alert, Linking, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import Svg, { Rect } from "react-native-svg";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Swatch } from "@/common/components/ui/Rows";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { toast } from "@/common/utils/toast";
import { code128 } from "../utils/barcode";

/** A garment's photo, or its colour tile when it has none. */
export function GarmentThumb({ image, hex, size = 44 }: { image?: string; hex: string; size?: number }) {
	if (!image) return <Swatch hex={hex} size={size} />;
	return <Image source={{ uri: image }} style={{ width: size, height: size, borderRadius: size > 50 ? 16 : 12 }} contentFit="cover" accessibilityIgnoresInvertColors />;
}

/** The barcode of a garment drawn as the bars the website prints on its labels, with the code under it. */
export function BarcodeView({ value }: { value: string }) {
	const { colors } = useTheme();
	const { bars, width } = useMemo(() => code128(value), [value]);
	return (
		<View style={{ alignItems: "center", gap: 6 }}>
			<View style={{ alignSelf: "stretch", backgroundColor: "#ffffff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 8 }}>
				<Svg width="100%" height={72} viewBox={`0 0 ${width} 48`} preserveAspectRatio="none" accessibilityLabel={"Barcode " + value}>
					<Rect x={0} y={0} width={width} height={48} fill="#ffffff" />
					{bars.map((b) => <Rect key={b.x} x={b.x} y={0} width={b.width} height={48} fill="#000000" />)}
				</Svg>
			</View>
			<AppText weight="bold" mono>{value}</AppText>
		</View>
	);
}

interface PhotoFieldProps {
	label: string;
	value?: string;
	onChange: (uri: string | undefined) => void;
}

/** Choose a photo from the phone's library for a garment or a category. */
export function PhotoField({ label, value, onChange }: PhotoFieldProps) {
	const { colors } = useTheme();
	const [busy, setBusy] = useState(false);
	const pick = async () => {
		setBusy(true);
		try {
			const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
			if (!perm.granted) {
				if (!perm.canAskAgain) Alert.alert("Photo access is off", "Enable photo access in Settings to attach a photo.", [{ text: "Cancel" }, { text: "Open settings", onPress: () => Linking.openSettings() }]);
				else toast("Photo access is needed to attach a photo");
				return;
			}
			const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
			if (r.canceled) return;
			if ((r.assets[0].fileSize ?? 0) > 5 * 1024 * 1024) return toast("The photo must be 5 MB or smaller");
			onChange(r.assets[0].uri);
		} finally {
			setBusy(false);
		}
	};
	return (
		<View style={{ gap: 6 }}>
			<AppText size="sm" weight="semibold" color="muted">{label}</AppText>
			<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
				<View style={{ width: 72, height: 72, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
					{value ? <Image source={{ uri: value }} style={{ width: 72, height: 72 }} contentFit="cover" accessibilityIgnoresInvertColors /> : <AppText size="lg" color="muted">+</AppText>}
				</View>
				<View style={{ flex: 1, gap: 6 }}>
					<Button label={value ? "Change photo" : "Choose photo"} icon="plus" variant="ghost" size="sm" loading={busy} onPress={pick} />
					{value ? <Button label="Remove photo" variant="ghost" size="sm" onPress={() => onChange(undefined)} /> : null}
				</View>
			</View>
		</View>
	);
}
