import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { API_URL } from "./config";
import { ApiError, getApiSession } from "./client";

export type ExportFormat = "xlsx" | "pdf";
export type ExportQuery = Record<string, string | number | boolean | undefined | null>;

const MIME: Record<ExportFormat, string> = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", pdf: "application/pdf" };

const qs = (q: ExportQuery) => {
	const parts = Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false).map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
	return parts.length ? "?" + parts.join("&") : "";
};

// Downloads a list as an Excel or PDF file from the same server export the website uses (`?format=xlsx|pdf`, every row that matches
// the filters), saves it on the phone and opens the share sheet, where it can be saved to Files, opened, or sent on.
// `path` starts after /users/:id, like every other call.
export async function downloadExport(path: string, query: ExportQuery, format: ExportFormat, fallbackName: string): Promise<void> {
	const session = getApiSession();
	if (!session) throw new ApiError("Please sign in again", 401);
	const url = API_URL + "/users/" + session.userId + path + qs({ ...query, format });
	const dir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
	if (!dir) throw new ApiError("This device has no place to save the file");
	const target = dir + fallbackName.replace(/[^\w.-]+/g, "-") + "." + format;
	let res: FileSystem.FileSystemDownloadResult;
	try {
		res = await FileSystem.downloadAsync(url, target, { headers: { Authorization: "Bearer " + session.token } });
	} catch {
		throw new ApiError("Cannot reach the server. Check your connection.");
	}
	if (res.status !== 200) {
		// A refused export comes back as JSON with the reason.
		const text = await FileSystem.readAsStringAsync(res.uri).catch(() => "");
		await FileSystem.deleteAsync(res.uri, { idempotent: true }).catch(() => {});
		let reason = "";
		try { reason = JSON.parse(text)?.error ?? ""; } catch { /* not JSON */ }
		throw new ApiError(reason || "The download failed (" + res.status + ")", res.status);
	}
	if (!(await Sharing.isAvailableAsync())) throw new ApiError("Saving files is not available on this device");
	await Sharing.shareAsync(res.uri, { mimeType: MIME[format], UTI: format === "pdf" ? "com.adobe.pdf" : "org.openxmlformats.spreadsheetml.sheet", dialogTitle: fallbackName });
}

/** The filters of a list as the query string the export takes (empty ones left out). */
export const exportQuery = (q: ExportQuery) => qs(q).slice(1);
