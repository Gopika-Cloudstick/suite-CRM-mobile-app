import * as FileSystem from "expo-file-system/legacy";

import { API_URL } from "./config";

export class ApiError extends Error {
	status: number;
	/** The server's whole JSON answer (e.g. `payment_required` and `amount_due` on a return that still has money owing). */
	data?: any;
	constructor(message: string, status = 0, data?: any) {
		super(message);
		this.status = status;
		this.data = data;
	}
}

interface Session {
	token: string;
	userId: number;
}

let session: Session | null = null;
let onUnauthorized: (() => void) | null = null;

export const setApiSession = (s: Session | null) => { session = s; };
export const getApiSession = () => session;
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

type Query = Record<string, string | number | boolean | undefined | null>;
interface Options {
	body?: unknown;
	query?: Query;
}

const qs = (q?: Query) => {
	const parts = Object.entries(q ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
	return parts.length ? "?" + parts.join("&") : "";
};

// One call to the backend. Resolves to the whole JSON envelope; throws ApiError with the server's own sentence.
export async function request<T = any>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, opts: Options = {}): Promise<T> {
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), 25000);
	try {
		const res = await fetch(API_URL + path + qs(opts.query), {
			method,
			signal: ctrl.signal,
			headers: { Accept: "application/json", ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}), ...(session ? { Authorization: "Bearer " + session.token } : {}) },
			body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
		});
		const json = await res.json().catch(() => ({}));
		if (res.status === 401 && session && !path.endsWith("/login")) onUnauthorized?.();
		if (!res.ok || json?.success === false) throw new ApiError(json?.error || json?.message || "The server could not do that (" + res.status + ")", res.status, json);
		return json as T;
	} catch (e) {
		if (e instanceof ApiError) throw e;
		throw new ApiError("Cannot reach the server. Check your connection and the server address (" + API_URL + ").");
	} finally {
		clearTimeout(timer);
	}
}

// Paths below start after /users/:id, so every call is made as the signed-in person.
const mine = (p: string) => {
	if (!session) throw new ApiError("Please sign in again", 401);
	return "/users/" + session.userId + p;
};

export const api = {
	get: <T = any>(p: string, query?: Query) => request<T>("GET", mine(p), { query }),
	post: <T = any>(p: string, body?: unknown) => request<T>("POST", mine(p), { body: body ?? {} }),
	patch: <T = any>(p: string, body?: unknown) => request<T>("PATCH", mine(p), { body: body ?? {} }),
	del: <T = any>(p: string, body?: unknown) => request<T>("DELETE", mine(p), { body }),
	// A list endpoint: every row (limit 0), unwrapped.
	async list<T = any>(p: string, query: Query = {}): Promise<T[]> {
		const r = await request<any>("GET", mine(p), { query: { limit: 0, ...query } });
		return (r?.message?.data ?? r?.data ?? []) as T[];
	}
};

// Sends one picked photo or file (multipart), as the website does for garment, category and receipt images.
// The phone's own uploader sends it: React Native's fetch + FormData fails on many Android/iOS file URIs with a bare
// "Network request failed", which used to be reported as the server being unreachable.
export async function uploadFile(path: string, uri: string, field = "files"): Promise<any> {
	const name = uri.split("/").pop()?.split("?")[0] || "photo.jpg";
	const ext = name.split(".").pop()?.toLowerCase();
	const type = ext === "png" ? "image/png" : ext === "pdf" ? "application/pdf" : ext === "webp" ? "image/webp" : "image/jpeg";
	try {
		const res = await FileSystem.uploadAsync(API_URL + mine(path), uri, {
			httpMethod: "POST",
			uploadType: FileSystem.FileSystemUploadType.MULTIPART,
			fieldName: field,
			mimeType: type,
			headers: { Accept: "application/json", ...(session ? { Authorization: "Bearer " + session.token } : {}) }
		});
		let json: any = {};
		try { json = JSON.parse(res.body); } catch { /* not JSON */ }
		if (res.status === 401 && session) onUnauthorized?.();
		if (res.status < 200 || res.status >= 300 || json?.success === false) throw new ApiError(json?.error || json?.message || "The upload failed (" + res.status + ")", res.status);
		return json;
	} catch (e) {
		if (e instanceof ApiError) throw e;
		const why = e instanceof Error && e.message ? " (" + e.message + ")" : "";
		throw new ApiError("The file could not be uploaded" + why + ". Check your connection and try again.");
	}
}

// Copies a picked photo once into the app's own cache, so every upload of it (one per new piece) reads the same stable file and not
// the picker's temporary one (which the system may clear while several uploads run). Falls back to the original when it can't copy.
export async function snapshotFile(uri: string): Promise<{ uri: string; done: () => void }> {
	const ext = (uri.split("?")[0].split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
	const dest = (FileSystem.cacheDirectory ?? "") + "upload-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + "." + ext;
	try {
		if (!FileSystem.cacheDirectory) throw new Error("no cache");
		await FileSystem.copyAsync({ from: uri, to: dest });
		return { uri: dest, done: () => { void FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => undefined); } };
	} catch {
		return { uri, done: () => undefined };
	}
}

// A picture the phone just chose (not one that is already on the server).
export const isLocalFile = (uri?: string) => !!uri && !/^https?:/i.test(uri);
