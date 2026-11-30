import { API_URL } from "./config";

export class ApiError extends Error {
	status: number;
	constructor(message: string, status = 0) {
		super(message);
		this.status = status;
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
		if (!res.ok || json?.success === false) throw new ApiError(json?.error || json?.message || "The server could not do that (" + res.status + ")", res.status);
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
