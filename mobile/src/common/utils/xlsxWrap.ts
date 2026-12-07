import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

// Text wrapping for the Excel files the server builds. A cell whose style does not wrap keeps its text on one line and spills over the
// next columns, which is what cuts text off when the sheet is turned into a PDF. Every cell format (`<xf>` of `<cellXfs>` in
// xl/styles.xml) is given wrapText, so the text stays inside its own cell and the row grows to fit it. Row heights the server set on
// purpose and everything else in the file are left exactly as they were.

const XF = /<xf\b([^>]*?)(\/>|>([\s\S]*?)<\/xf>)/g;
const ALIGNMENT = /<alignment\b([^>]*?)(\/?)>/;

function wrapXf(attrs: string, inner: string): string {
	if (ALIGNMENT.test(inner)) {
		const next = inner.replace(ALIGNMENT, (_m, a: string, close: string) => `<alignment${a.replace(/\swrapText="[^"]*"/, "")} wrapText="1"${close}>`);
		return `<xf${attrs.replace(/\sapplyAlignment="[^"]*"/, "")} applyAlignment="1">${next}</xf>`;
	}
	return `<xf${attrs.replace(/\sapplyAlignment="[^"]*"/, "")} applyAlignment="1"><alignment wrapText="1"/>${inner}</xf>`;
}

/** styles.xml with wrapText on in every cell format. */
export function wrapStylesXml(xml: string): string {
	return xml.replace(/(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/, (_m, open: string, body: string, close: string) =>
		open + body.replace(XF, (_x, attrs: string, tail: string, inner: string | undefined) => wrapXf(attrs, tail === "/>" ? "" : inner ?? "")) + close
	);
}

/** A sheet with fixed row heights removed, so every row grows to show its wrapped text (a fixed height would cut it off). */
export function autoHeightSheetXml(xml: string): string {
	return xml.replace(/<row\b[^>]*>/g, (tag) => tag.replace(/\s(?:ht|customHeight)="[^"]*"/g, ""));
}

/** The bytes of an .xlsx with text wrapping on; the same bytes back if nothing had to change. */
export function wrapXlsxText(bytes: Uint8Array): Uint8Array {
	const files = unzipSync(bytes);
	let changed = false;
	const styles = files["xl/styles.xml"];
	if (styles) {
		const before = strFromU8(styles);
		const after = wrapStylesXml(before);
		if (after !== before) { files["xl/styles.xml"] = strToU8(after); changed = true; }
	}
	for (const name of Object.keys(files)) {
		if (!/^xl\/worksheets\/[^/]+\.xml$/.test(name)) continue;
		const before = strFromU8(files[name]);
		const after = autoHeightSheetXml(before);
		if (after !== before) { files[name] = strToU8(after); changed = true; }
	}
	return changed ? zipSync(files) : bytes;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function base64ToBytes(b64: string): Uint8Array {
	const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
	const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
	let o = 0;
	for (let i = 0; i < clean.length; i += 4) {
		const n = (B64.indexOf(clean[i]) << 18) | (B64.indexOf(clean[i + 1]) << 12) | ((B64.indexOf(clean[i + 2]) & 63) << 6) | (B64.indexOf(clean[i + 3]) & 63);
		out[o++] = (n >> 16) & 255;
		if (i + 2 < clean.length) out[o++] = (n >> 8) & 255;
		if (i + 3 < clean.length) out[o++] = n & 255;
	}
	return out.subarray(0, o);
}

export function bytesToBase64(bytes: Uint8Array): string {
	let s = "";
	for (let i = 0; i < bytes.length; i += 3) {
		const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
		s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=");
	}
	return s;
}
