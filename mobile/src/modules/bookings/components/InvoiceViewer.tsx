import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import * as FileSystem from "expo-file-system/legacy";

import { ApiError } from "@/common/api/client";
import { deliverFile, fetchInvoicePdf } from "@/common/api/exporter";
import { syncAll } from "@/common/api/sync";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Icon, type IconName } from "@/common/components/ui/Icon";
import { PdfView } from "@/common/components/ui/PdfView";
import { Toast } from "@/common/components/ui/Toast";
import { useTheme } from "@/common/theme/ThemeProvider";
import { sizes } from "@/common/theme/tokens";
import { openPrintDialog } from "@/common/utils/printDialog";
import { toast } from "@/common/utils/toast";
import { InvoiceEditor } from "@/modules/invoices/components/InvoiceEditor";
import type { Booking } from "../types/booking.types";

interface Props {
	booking: Booking;
	visible: boolean;
	onClose: () => void;
	/** Buttons under the PDF (for example Edit invoice, Cancel invoice). */
	/** Shows an Edit invoice button that opens the editing right under the invoice, as on the website. */
	editable?: boolean;
	actions?: { label: string; variant?: "solid" | "ghost" | "danger"; onPress: () => void }[];
}

type File = { uri: string; name: string };

// The invoice itself, as the website shows it: the PDF the server builds from the rental shop's own invoice template and branding,
// full screen, with Print, Download and Share in the top bar. Nothing is drawn on the phone, so the phone, the website and the file that
// is saved or shared are always the same document. If the server cannot supply it, the person is told why and can try again.
export function InvoiceViewer({ booking: b, visible, onClose, actions, editable }: Props) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const no = b.invoice?.no ?? "";
	const [file, setFile] = useState<File | null>(null);
	const [error, setError] = useState("");
	const [editing, setEditing] = useState(false);
	const [busy, setBusy] = useState<"save" | "share" | "print" | null>(null);

	// Fetched fresh each time it is opened (and on Try again), so edits, payments and discounts are always on it.
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		if (!visible || !no) return;
		let live = true;
		(async () => {
			try {
				let f: File;
				try {
					f = await fetchInvoicePdf(no);
				} catch (e) {
					if (!(e instanceof ApiError) || e.status === 401) throw e;
					// A just-created invoice may not have been read from the server yet: refresh once, then ask again.
					await syncAll().catch(() => {});
					f = await fetchInvoicePdf(no);
				}
				if (live) setFile(f);
			} catch (e) {
				if (live) setError(e instanceof Error && e.message ? e.message : "Could not get the invoice PDF from the server");
			}
		})();
		return () => { live = false; };
	}, [visible, no, attempt]);

	// Closing drops the file, so the next opening never flashes an out-of-date copy.
	const close = () => { setFile(null); setError(""); setEditing(false); onClose(); };

	const act = async (mode: "save" | "share" | "print") => {
		if (!file || busy) return;
		setBusy(mode);
		try {
			let current = file; // the cached copy can vanish (system cache cleanup): fetch it again instead of failing
			if (!(await FileSystem.getInfoAsync(current.uri).catch(() => null))?.exists) { current = await fetchInvoicePdf(no); setFile(current); }
			if (mode === "print") await openPrintDialog({ uri: current.uri });
			else if ((await deliverFile(current.uri, current.name, "pdf", mode)) === "saved") toast("Invoice PDF saved");
		} catch (e) {
			toast(e instanceof Error && e.message ? e.message : "Could not complete that");
		} finally {
			setBusy(null);
		}
	};

	if (!b.invoice) return null;
	const all = [...(editable ? [{ label: "Edit invoice", variant: "ghost" as const, onPress: () => setEditing(true) }] : []), ...(actions ?? [])];

	const action = (icon: IconName, label: string, mode: "save" | "share" | "print") => (
		<Pressable key={mode} onPress={() => act(mode)} disabled={!file || !!busy} accessibilityRole="button" accessibilityLabel={label}
			style={{ width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center", opacity: !file || (busy && busy !== mode) ? 0.4 : 1 }}>
			<Icon name={icon} color={busy === mode ? colors.muted : colors.text} />
		</Pressable>
	);

	return (
		<Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={close}>
			<View style={{ flex: 1, backgroundColor: colors.surface, paddingTop: insets.top }}>
				<View style={{ flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border, paddingRight: 4 }}>
					<Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close" style={{ width: sizes.control, height: sizes.control, alignItems: "center", justifyContent: "center" }}>
						<Icon name="back" color={colors.text} />
					</Pressable>
					<AppText weight="bold" numberOfLines={1} style={{ flex: 1 }}>{"Invoice " + no}</AppText>
					{action("print", "Print", "print")}
					{action("download", "Download PDF", "save")}
					{action("share", "Share PDF", "share")}
				</View>
				<View style={{ flex: 1 }}>
					{file ? <PdfView key={file.uri} uri={file.uri} /> : error ? (
						<View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14 }}>
							<AppText weight="bold" style={{ textAlign: "center" }}>The invoice could not be opened</AppText>
							<AppText size="sm" color="muted" style={{ textAlign: "center" }}>{error}</AppText>
							<Button label="Try again" variant="ghost" onPress={() => { setError(""); setAttempt((n) => n + 1); }} />
						</View>
					) : (
						<View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
							<AppText color="muted">Getting the invoice…</AppText>
						</View>
					)}
				</View>
				{actions?.length || editable ? (
					<View style={{ gap: 10, padding: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.border }}>
						{Array.from({ length: Math.ceil(all.length / 2) }, (_, i) => all.slice(i * 2, i * 2 + 2)).map((pair) => (
							<View key={pair[0].label} style={{ flexDirection: "row", gap: 10 }}>
								{pair.map((a) => <Button key={a.label} label={a.label} variant={a.variant ?? "ghost"} flex={1} onPress={a.onPress} />)}
								{pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
							</View>
						))}
					</View>
				) : <View style={{ height: insets.bottom }} />}
				<InvoiceEditor booking={b} visible={editing} onClose={() => setEditing(false)} onSaved={() => { setFile(null); setAttempt((n) => n + 1); }} />
				<Toast placement="top" />
			</View>
		</Modal>
	);
}
