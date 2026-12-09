import { useState } from "react";
import { View } from "react-native";

import { downloadExport, type ExportFormat } from "@/common/api/exporter";
import { useScope } from "@/common/hooks/useLookups";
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
}

const parse = (s?: string) => Object.fromEntries((s ?? "").split("&").filter(Boolean).map((p) => { const at = p.indexOf("="); const k = at < 0 ? p : p.slice(0, at); const v = at < 0 ? "" : p.slice(at + 1); return [decodeURIComponent(k), decodeURIComponent(v)]; }));

// The Excel and PDF downloads of a list, as the website has: one header icon that opens a small sheet with both.
// The whole filtered list is exported, not only the rows loaded on the screen.
export function ExportAction({ path, query, name, title }: Props) {
	const scope = useScope();
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState<ExportFormat | null>(null);
	const run = async (format: ExportFormat) => {
		setBusy(format);
		try {
			// A file always belongs to the branch being worked in: unless the list was filtered to a branch, the selected branch is sent.
			const q = parse(query);
			if (!q.branch_id && /^\d+$/.test(scope.branchId)) q.branch_id = scope.branchId;
			const how = await downloadExport(path, q, format, name);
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
