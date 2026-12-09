import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

import { API_URL } from "./config";
import { ApiError, getApiSession } from "./client";
import { invoiceIds, voucherIds } from "./mappers";
import { base64ToBytes, bytesToBase64, wrapXlsxText } from "@/common/utils/xlsxWrap";

export type ExportFormat = "xlsx" | "pdf";
export type ExportQuery = Record<string, string | number | boolean | undefined | null>;

const MIME: Record<ExportFormat, string> = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pdf: "application/pdf" };

const qs = (q: ExportQuery) => {
	const parts = Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
	return parts.length ? "?" + parts.join("&") : "";
};

// The folder the person picked for downloads on Android, asked for once and reused while the app is open.
let saveDir: string | null = null;

// Android: writes the file straight into a folder the person chose (the system folder picker, once), with no share sheet.
async function saveToFolder(uri: string, name: string, format: ExportFormat): Promise<void> {
	const saf = FileSystem.StorageAccessFramework;
	if (!saveDir) {
		const perm = await saf.requestDirectoryPermissionsAsync();
		if (!perm.granted) throw new ApiError("Choose a folder to save the file in");
		saveDir = perm.directoryUri;
	}
	const data = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
	try {
		const dest = await saf.createFileAsync(saveDir, name, MIME[format]);
		await saf.writeAsStringAsync(dest, data, { encoding: FileSystem.EncodingType.Base64 });
	} catch {
		saveDir = null; // the folder is no longer usable: ask again next time
		throw new ApiError("The file could not be saved in that folder. Try again and pick another folder.");
	}
}

// Downloads a list as an Excel or PDF file from the same server export the website uses (`?format=xlsx|pdf`, every row that matches
// the filters) and saves it on the phone. Android saves it straight into a chosen folder; iOS has no shared downloads folder, so there
// it opens the share sheet, where "Save to Files" keeps it. Returns what happened, for the message shown to the person.
// `path` starts after /users/:id, like every other call.
export async function downloadExport(path: string, query: ExportQuery, format: ExportFormat, fallbackName: string, mode: "save" | "share" = "save", sendFormat = true): Promise<"saved" | "shared"> {
	const uri = await fetchExport(path, query, format, fallbackName, sendFormat);
	return deliverFile(uri, fallbackName, format, mode);
}

// Downloads the file from the server into the phone's cache and returns where it is. Nothing is handed to the person here.
export async function fetchExport(path: string, query: ExportQuery, format: ExportFormat, fallbackName: string, sendFormat = true): Promise<string> {
	const session = getApiSession();
	if (!session) throw new ApiError("Please sign in again", 401);
	const url = API_URL + "/users/" + session.userId + path + qs(sendFormat ? { ...query, format } : query);
	const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
	if (!dir) throw new ApiError("This device has no place to save the file");
	const target = dir + fallbackName.replace(/[^\w.-]+/g, "-") + "." + format;
	let res: FileSystem.FileSystemDownloadResult;
	try {
		res = await FileSystem.downloadAsync(url, target, { headers: { Authorization: "Bearer " + session.token } });
	} catch {
		throw new ApiError("Cannot reach the server. Check your connection.");
	}
	const kind = String(res.headers?.["Content-Type"] ?? res.headers?.["content-type"] ?? "").toLowerCase();
	if (res.status !== 200 || (format === "pdf" && kind && !kind.includes("pdf") && !kind.includes("octet-stream"))) {
		// A refused export comes back as JSON with the reason.
		const text = await FileSystem.readAsStringAsync(res.uri).catch(() => "");
		await FileSystem.deleteAsync(res.uri, { idempotent: true }).catch(() => {});
		let reason = "";
		try { reason = JSON.parse(text)?.error ?? ""; } catch { /* not JSON */ }
		throw new ApiError(reason || "The download failed (" + res.status + ")", res.status || 500);
	}
	if (format === "xlsx") await wrapExcelText(res.uri);
	return res.uri;
}

// Turns text wrapping on in every cell of a downloaded Excel file, so text stays inside its cell instead of running over the next
// columns (which cuts it off when the sheet is made into a PDF). If the file cannot be changed it is kept as the server made it.
async function wrapExcelText(uri: string): Promise<void> {
	try {
		const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
		const bytes = base64ToBytes(b64);
		const wrapped = wrapXlsxText(bytes);
		if (wrapped !== bytes) await FileSystem.writeAsStringAsync(uri, bytesToBase64(wrapped), { encoding: FileSystem.EncodingType.Base64 });
	} catch {
		/* leave the file as downloaded */
	}
}

// Hands a finished file on the phone to the person: Android "save" writes it into a chosen folder, everything else opens the share sheet.
// If the folder cannot be used, the share sheet is opened instead, (also when the folder pick is cancelled), so the file is never lost.
export async function deliverFile(uri: string, name: string, format: ExportFormat, mode: "save" | "share"): Promise<"saved" | "shared"> {
	if (Platform.OS === "android" && mode === "save") {
		try {
			await saveToFolder(uri, name.replace(/[^\w.-]+/g, "-"), format);
			// The source file is kept: callers (the invoice viewer) still use it for Share/Print after a save. It is in the OS-managed cache.
			return "saved";
		} catch {
			/* folder cancelled or unusable: fall through to the share sheet so the file is never lost */
		}
	}
	if (!(await Sharing.isAvailableAsync())) throw new ApiError("Saving files is not available on this device");
	if (!(await FileSystem.getInfoAsync(uri).catch(() => null))?.exists) throw new ApiError("The file is no longer on the device. Please try again.");
	const opts = { mimeType: MIME[format], UTI: format === "pdf" ? "com.adobe.pdf" : "org.openxmlformats.spreadsheetml.sheet", dialogTitle: name };
	try {
		await Sharing.shareAsync(uri, opts);
	} catch (e) {
		// "Not allowed to read file under given URL": share a fresh copy kept in the app's own cache folder.
		const base = FileSystem.cacheDirectory;
		if (!base) throw e;
		const copy = base + "share-" + Date.now() + "." + format;
		await FileSystem.copyAsync({ from: uri, to: copy });
		await Sharing.shareAsync(copy, opts);
	}
	return "shared";
}

/** The shop's invoice PDF from the server (its own template and branding, the same file the website downloads), as a file on the phone. */
export async function fetchInvoicePdf(invoiceNo: string): Promise<{ uri: string; name: string }> {
	const id = invoiceIds.get(invoiceNo);
	if (!id) throw new ApiError("This invoice is not on the server yet. Pull down to refresh and try again.");
	const name = "invoice-" + invoiceNo.replace(/[/ ]/g, "-");
	return { uri: await fetchExport("/invoice/" + id + "/pdf", {}, "pdf", name, false), name };
}

/** The payment voucher PDF from the server (the same file the website's Download PDF button saves), as a file on the phone. */
export async function fetchVoucherPdf(expenseId: string, voucherNo: string): Promise<{ uri: string; name: string }> {
	const id = voucherIds.get(expenseId);
	if (!id) throw new ApiError("This voucher is not on the server yet. Pull down to refresh and try again.");
	const name = voucherNo.replace(/[/ ]/g, "-");
	return { uri: await fetchExport("/voucher/" + id + "/pdf", {}, "pdf", name, false), name };
}

/** The filters of a list as the query string the export takes (empty ones left out). */
export const exportQuery = (q: ExportQuery) => qs(q).slice(1);
