import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { WebView } from "react-native-webview";
import * as FileSystem from "expo-file-system/legacy";

import { AppText } from "./AppText";
import { useTheme } from "@/common/theme/ThemeProvider";

interface Props {
	/** A PDF file on the phone (file:// uri). */
	uri: string;
}

// Larger files are not drawn inside the page (the embedded copy alone would exhaust the WebView and close the app): Share/Download still work.
const MAX_INLINE_BYTES = 6 * 1024 * 1024;

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/";

// Android's WebView cannot open a PDF by itself, so the page is drawn with pdf.js, one canvas per page, fitted to the screen width.
// The file's bytes are handed in as base64, so nothing about the invoice leaves the phone.
const androidPage = (b64: string) => `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=5, user-scalable=yes"/>
<style>html,body{margin:0;background:#e5e7eb}canvas{display:block;margin:8px auto;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2)}</style>
</head><body><div id="pages"></div>
<script src="${PDFJS}pdf.min.js"></script>
<script>
(function () {
	function post(m) { window.ReactNativeWebView.postMessage(m); }
	if (!window.pdfjsLib) { post("offline"); return; }
	pdfjsLib.GlobalWorkerOptions.workerSrc = "${PDFJS}pdf.worker.min.js";
	var bin = atob("${b64}"), data = new Uint8Array(bin.length);
	for (var i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
	pdfjsLib.getDocument({ data: data }).promise.then(async function (pdf) {
		var host = document.getElementById("pages"), width = Math.min(window.innerWidth, 900) - 16, ratio = Math.min(window.devicePixelRatio || 1, 2);
		for (var n = 1; n <= Math.min(pdf.numPages, 20); n++) {
			var page = await pdf.getPage(n), base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: (width / base.width) * ratio });
			var c = document.createElement("canvas");
			c.width = vp.width; c.height = vp.height; c.style.width = width + "px"; c.style.height = vp.height / ratio + "px";
			host.appendChild(c);
			await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
			page.cleanup();
			if (n === 1) post("ready");
		}
	}).catch(function () { post("error"); });
})();
</script></body></html>`;

// Shows a PDF (give it key={uri} so a new file starts from a clean state) that is already on the phone, inside the app. iOS draws it natively; Android draws it with pdf.js (see above).
export function PdfView({ uri }: Props) {
	const { colors } = useTheme();
	const [b64, setB64] = useState<string | null>(null);
	const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
	const android = Platform.OS === "android";

	useEffect(() => {
		if (!android) return;
		let live = true;
		FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })
			.then((d) => { if (!live) return; if (d.length > MAX_INLINE_BYTES * 1.37) setState("failed"); else setB64(d); })
			.catch(() => live && setState("failed"));
		return () => { live = false; };
	}, [uri, android]);

	const source = useMemo(() => (android ? (b64 ? { html: androidPage(b64), baseUrl: PDFJS } : null) : { uri }), [android, b64, uri]);

	return (
		<View style={{ flex: 1, backgroundColor: "#e5e7eb" }}>
			{source && state !== "failed" ? (
				<WebView
					source={source}
					originWhitelist={["*"]}
					allowFileAccess
					allowingReadAccessToURL={uri.slice(0, uri.lastIndexOf("/") + 1)}
					javaScriptEnabled
					scalesPageToFit
					startInLoadingState={false}
					bounces={false}
					onLoadEnd={() => !android && setState((x) => (x === "failed" ? x : "ready"))}
					onError={() => setState("failed")}
					onHttpError={() => setState("failed")}
					onRenderProcessGone={() => setState("failed")}
					onContentProcessDidTerminate={() => setState("failed")}
					onMessage={(e) => setState(e.nativeEvent.data === "ready" ? "ready" : "failed")}
					style={{ flex: 1, backgroundColor: "transparent" }}
				/>
			) : null}
			{state === "loading" ? (
				<View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }} pointerEvents="none">
					<ActivityIndicator color={colors.primary} />
				</View>
			) : null}
			{state === "failed" ? (
				<View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.surface }}>
					<AppText weight="bold" style={{ textAlign: "center" }}>The invoice cannot be shown on this screen</AppText>
					<AppText size="sm" color="muted" style={{ textAlign: "center", marginTop: 6 }}>Use Share or Download above to open it in another app.</AppText>
				</View>
			) : null}
		</View>
	);
}
