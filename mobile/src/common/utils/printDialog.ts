import * as Print from "expo-print";

import { deliverFile } from "@/common/api/exporter";

// expo-print refuses a second printAsync while one is still pending ("Another print request is already in progress"). That
// happened on a double tap, and when Print was tapped from a menu that was still closing. Every print goes through here:
// a repeated tap while a dialog is opening is ignored, and the dialog opens once the screen has settled.
const ALREADY = /already in progress/i;
const TAP_WINDOW_MS = 1500;
let startedAt = 0;
let running = false;

export type PrintSource = { html: string } | { uri: string };

export async function openPrintDialog(source: PrintSource): Promise<void> {
	// Only a quick repeat tap is swallowed. A later tap is always tried, so a dialog that never reported back can never leave
	// Print dead: if the system still refuses, the fallback below hands the document over as a PDF.
	if (running && Date.now() - startedAt < TAP_WINDOW_MS) return;
	const mine = (startedAt = Date.now());
	running = true;
	try {
		// Let a closing menu/modal finish its animation first; printing over it is refused on some phones.
		await new Promise<void>((resolve) => setTimeout(resolve, 350));
		try {
			await Print.printAsync(source);
		} catch (e) {
			if (!ALREADY.test(e instanceof Error ? e.message : String(e))) throw e;
			// The system still thinks an earlier dialog is open and will not open another. The document must not be lost:
			// hand it over as a PDF (share sheet: print, save, send) instead.
			const uri = "uri" in source ? source.uri : (await Print.printToFileAsync({ html: source.html })).uri;
			await deliverFile(uri, "print", "pdf", "share");
		}
	} finally {
		if (startedAt === mine) running = false;
	}
}
