import { useState } from "react";
import { View } from "react-native";

import { downloadExport, type ExportFormat } from "@/common/api/exporter";
import { toast } from "@/common/utils/toast";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { HeaderAction } from "./HeaderAction";
import { Sheet } from "./Sheet";

interface Props {
	/** The server's list endpoint, after /users/:id (for example "/booking"). */
	path: string;
	/** The filters the list is showing, as a query string (without "?"), so the file holds the same rows as the screen. */
	query?: string;
	/** The file name, without the extension. */
	name: string;
	/** Shown as the sheet's title. */
	title?: string;
	/** Builds the PDF on the phone from the rows on screen instead of asking the server (the server file is only used for Excel). */
	onPdf?: () => Promise<"saved" | "shared">;
}

const parse = (s?: string) => Object.fromEntries((s ?? "").split("&").filter(Boolean).map((p) => { const [k, v = ""] = p.split("="); return [decodeURIComponent(k), decodeURIComponent(v)]; }));

// The Excel and PDF downloads of a list, as the website has: one header icon that opens a small sheet with both.
// The whole filtered list is exported, not only the rows loaded on the screen.
export function ExportAction({ path, query, name, title, onPdf }: Props) {
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState<ExportFormat | null>(null);
	const run = async (format: ExportFormat) => {
		setBusy(format);
		try {
			const how = format === "pdf" && onPdf ? await onPdf() : await downloadExport(path, parse(query), format, name);
			if (how === "saved") toast(`${format === "pdf" ? "PDF" : "Excel file"} saved to your device`);
			setOpen(false);
		} catch (e) {
			toast(e instanceof Error ? e.message : "Download failed");
		} finally {
			setBusy(null);
		}
	};
	return (
		<>
			<HeaderAction icon="download" label="Download" onPress={() => setOpen(true)} />
			<Sheet visible={open} title={title ?? "Download"} onClose={() => !busy && setOpen(false)}>
				<AppText color="muted">Download the list as it is filtered now.</AppText>
				<View style={{ gap: 10 }}>
					<Button label="Excel (.xlsx)" icon="download" block loading={busy === "xlsx"} disabled={!!busy} onPress={() => void run("xlsx")} />
					<Button label="PDF" icon="download" variant="ghost" block loading={busy === "pdf"} disabled={!!busy} onPress={() => void run("pdf")} />
				</View>
			</Sheet>
		</>
	);
}
