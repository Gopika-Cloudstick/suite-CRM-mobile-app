import { useMemo, useRef, useState } from "react";
import { Alert, Linking, Modal, Platform, Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Directory, File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library/legacy";
import Svg, { Rect, Text as SvgText } from "react-native-svg";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Swatch } from "@/common/components/ui/Rows";
import { useTheme } from "@/common/theme/ThemeProvider";
import { radius } from "@/common/theme/tokens";
import { toast } from "@/common/utils/toast";
import { chooseFromLibrary, takePhoto } from "@/common/utils/photoPicker";
import { code128 } from "../utils/barcode";

/** A garment's photo, or its colour tile when it has none. */
export function GarmentThumb({ image, hex, size = 44 }: { image?: string; hex: string; size?: number }) {
	if (!image) return <Swatch hex={hex} size={size} />;
	// Cached on disk and in memory, decoded at the tile size, and faded over the colour tile so a slow load never shows an empty box.
	return (
		<View style={{ width: size, height: size, borderRadius: size > 50 ? 16 : 12, overflow: "hidden" }}>
			<Swatch hex={hex} size={size} />
			<Image
				source={{ uri: image }}
				style={{ position: "absolute", width: size, height: size }}
				contentFit="cover"
				cachePolicy="memory-disk"
				recyclingKey={image}
				transition={120}
				priority="high"
				accessibilityIgnoresInvertColors
			/>
		</View>
	);
}

/** A photo shown full screen over a dark backdrop; a tap anywhere closes it. */
export function PhotoViewer({ image, visible, onClose }: { image: string; visible: boolean; onClose: () => void }) {
	// Not mounted while closed, so a large photo is only decoded when opened and is released when closed.
	if (!visible) return null;
	return (
		<Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
			<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photo" style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", justifyContent: "center" }}>
				<Image source={{ uri: image }} style={{ width: "100%", height: "80%" }} contentFit="contain" cachePolicy="memory-disk" onError={onClose} accessibilityIgnoresInvertColors />
			</Pressable>
		</Modal>
	);
}

/** The barcode of a garment drawn as the bars the website prints on its labels, with the code under it. */
export function BarcodeView({ value }: { value: string }) {
	const { colors } = useTheme();
	const { bars, width } = useMemo(() => code128(value), [value]);
	// The image that is saved is drawn off to the side at a fixed size (bars plus the code under them), so the file is sharp and not stretched.
	const art = useRef<{ toDataURL: (cb: (base64: string) => void, options?: object) => void } | null>(null);
	const [busy, setBusy] = useState(false);
	const SCALE = 4;
	const W = width * SCALE;
	const H = 48 * SCALE + 40;
	const download = () => {
		if (busy || !art.current) return;
		setBusy(true);
		art.current.toDataURL(async (base64) => {
			const name = `barcode-${value.replace(/[^A-Za-z0-9_-]/g, "_")}.png`;
			try {
				if (Platform.OS === "android") {
					// Android: the user picks the folder (Downloads, Documents...) and the PNG is written there. Needs no storage permission.
					let dir: Directory;
					try {
						dir = await Directory.pickDirectoryAsync();
					} catch {
						return; // folder picker closed without choosing
					}
					const out = dir.createFile(name, "image/png");
					out.write(base64, { encoding: "base64" });
					toast("Barcode saved as " + name);
				} else {
					// iOS: save into the Photos library.
					const file = new File(Paths.cache, name);
					if (file.exists) file.delete();
					file.create();
					file.write(base64, { encoding: "base64" });
					const perm = await MediaLibrary.requestPermissionsAsync(true);
					if (!perm.granted) {
						Alert.alert("Photo access is off", "Allow photo access in Settings to download the barcode.", [{ text: "Cancel" }, { text: "Open settings", onPress: () => Linking.openSettings() }]);
						return;
					}
					await MediaLibrary.saveToLibraryAsync(file.uri);
					toast("Barcode saved to Photos");
				}
			} catch (e) {
				toast("Could not save the barcode: " + (e instanceof Error ? e.message : String(e)));
			} finally {
				setBusy(false);
			}
		}, { width: W, height: H });
	};
	return (
		<View style={{ alignItems: "center", gap: 6 }}>
			<View style={{ alignSelf: "stretch", backgroundColor: "#ffffff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, paddingVertical: 8 }}>
				<Svg width="100%" height={72} viewBox={`0 0 ${width} 48`} preserveAspectRatio="none" accessibilityLabel={"Barcode " + value}>
					<Rect x={0} y={0} width={width} height={48} fill="#ffffff" />
					{bars.map((b) => <Rect key={b.x} x={b.x} y={0} width={b.width} height={48} fill="#000000" />)}
				</Svg>
			</View>
			<AppText weight="bold" mono>{value}</AppText>
			<Button label="Download barcode" icon="receipt" variant="ghost" size="sm" loading={busy} onPress={download} />
			<View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, opacity: 0, overflow: "hidden" }}>
				<Svg ref={art as never} width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
					<Rect x={0} y={0} width={W} height={H} fill="#ffffff" />
					{bars.map((b) => <Rect key={b.x} x={b.x * SCALE} y={0} width={b.width * SCALE} height={48 * SCALE} fill="#000000" />)}
					<SvgText x={W / 2} y={48 * SCALE + 28} fontSize={26} fontWeight="bold" fill="#000000" textAnchor="middle">{value}</SvgText>
				</Svg>
			</View>
		</View>
	);
}

interface PhotoFieldProps {
	label: string;
	value?: string;
	onChange: (uri: string | undefined) => void;
}

/** Take a photo with the camera, or choose one from the phone's library, for a garment, a product or a category. */
export function PhotoField({ label, value, onChange }: PhotoFieldProps) {
	const { colors } = useTheme();
	const [busy, setBusy] = useState(false);
	const get = async (source: "camera" | "library") => {
		setBusy(true);
		try {
			const p = await (source === "camera" ? takePhoto() : chooseFromLibrary());
			if (p) onChange(p.uri);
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
					<Button label="Take photo" icon="plus" variant="ghost" size="sm" disabled={busy} onPress={() => void get("camera")} />
					<Button label={value ? "Choose another from gallery" : "Choose from gallery"} icon="plus" variant="ghost" size="sm" disabled={busy} onPress={() => void get("library")} />
					{value ? <Button label="Remove photo" variant="ghost" size="sm" onPress={() => onChange(undefined)} /> : null}
				</View>
			</View>
		</View>
	);
}
