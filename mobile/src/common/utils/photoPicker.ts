import { Alert, Linking } from "react-native";
import * as ImagePicker from "expo-image-picker";

import { toast } from "@/common/utils/toast";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface PickedPhoto {
	uri: string;
	name: string;
	size?: number;
}

const QUALITY = 0.7;

const named = (a: ImagePicker.ImagePickerAsset): PickedPhoto => ({ uri: a.uri, name: a.fileName || a.uri.split("/").pop()?.split("?")[0] || "photo.jpg", size: a.fileSize });

// Asks for a permission once; a refusal that cannot be asked again points the person to Settings instead of failing silently.
async function allowed(perm: ImagePicker.PermissionResponse, what: "camera" | "photos", why: string): Promise<boolean> {
	if (perm.granted) return true;
	const label = what === "camera" ? "Camera" : "Photo";
	if (perm.canAskAgain) toast(`${label} access is needed ${why}`);
	else Alert.alert(`${label} access is off`, `Enable ${what === "camera" ? "camera" : "photo"} access in Settings ${why}.`, [{ text: "Cancel" }, { text: "Open settings", onPress: () => void Linking.openSettings() }]);
	return false;
}

/** Opens the device camera and returns the photo just taken, or null when cancelled, refused or too large. */
export async function takePhoto(limitBytes: number = MAX_UPLOAD_BYTES): Promise<PickedPhoto | null> {
	try {
		const perm = await ImagePicker.requestCameraPermissionsAsync();
		if (!(await allowed(perm, "camera", "to take a photo"))) return null;
		const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: QUALITY });
		if (r.canceled || !r.assets?.[0]) return null;
		const p = named(r.assets[0]);
		if ((p.size ?? 0) > limitBytes) { toast("The photo must be 5 MB or smaller"); return null; }
		return p;
	} catch {
		toast("The camera could not be opened on this device");
		return null;
	}
}

/** Opens the photo library for one image and returns it, or null when cancelled, refused or too large. */
export async function chooseFromLibrary(limitBytes: number = MAX_UPLOAD_BYTES): Promise<PickedPhoto | null> {
	const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
	if (!(await allowed(perm, "photos", "to attach a photo"))) return null;
	const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: QUALITY });
	if (r.canceled || !r.assets?.[0]) return null;
	const p = named(r.assets[0]);
	if ((p.size ?? 0) > limitBytes) { toast("The photo must be 5 MB or smaller"); return null; }
	return p;
}
