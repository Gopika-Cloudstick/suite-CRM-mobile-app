import { deliverFile, fetchVoucherPdf } from "@/common/api/exporter";
import { openPrintDialog } from "@/common/utils/printDialog";
import { voucherDeleteOnServer, voucherDetailsOnServer, voucherReceiptOnServer } from "@/common/api/writes";
import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as DocumentPicker from "expo-document-picker";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { Empty } from "@/common/components/ui/Empty";
import { TextField } from "@/common/components/ui/Fields";
import { KvList } from "@/common/components/ui/Kv";
import { ReasonSheet } from "@/common/components/ui/ReasonSheet";
import { Sheet } from "@/common/components/ui/Sheet";
import { useCan, useCfg } from "@/common/hooks/useLookups";
import { useTheme } from "@/common/theme/ThemeProvider";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { takePhoto } from "@/common/utils/photoPicker";
import { useAppSelector } from "@/store/hooks";
import { amountInWords, modeLabel } from "../utils/expenseMath";

// The payment voucher, laid out like the website's: number and date, category, the branch it is paid from, who authorised it
// and how, the amount (also in words), the payment details, the remarks and the supporting bill.
export default function VoucherDetailPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { colors } = useTheme();
	const cfg = useCfg();
	const can = useCan();
	const e = useAppSelector((s) => s.expenses.expenses.find((x) => x.id === id));
	const branch = useAppSelector((s) => s.branches.branches.find((b) => b.id === e?.branch));
	const [editing, setEditing] = useState(false);
	const [details, setDetails] = useState("");
	const [del, setDel] = useState(false);
	const [busy, setBusy] = useState<"print" | "save" | null>(null);
	const v = e?.voucher;
	if (!e || !v) return <Screen title="Voucher"><Empty text="Voucher not found" /></Screen>;
	const change = can("Expense", "change");

	const photoReceipt = async () => {
		const p = await takePhoto();
		if (p) void voucherReceiptOnServer(e.id, p.uri);
	};

	const pickReceipt = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"] });
		if (r.canceled) return;
		if ((r.assets[0].size ?? 0) > 5 * 1024 * 1024) return toast("The file must be 5 MB or smaller");
		void voucherReceiptOnServer(e.id, r.assets[0].uri);
	};

	// The PDF is the one the server builds for the website, so the phone prints and saves the identical document.
	const pdf = async (mode: "print" | "save") => {
		if (busy) return;
		setBusy(mode);
		try {
			const f = await fetchVoucherPdf(e.id, v.no);
			if (mode === "print") await openPrintDialog({ uri: f.uri });
			else if ((await deliverFile(f.uri, f.name, "pdf", "save")) === "saved") toast("Voucher PDF saved");
		} catch (err) {
			toast(err instanceof Error && err.message ? err.message : "Could not get the voucher PDF");
		} finally {
			setBusy(null);
		}
	};

	const label = (t: string) => <AppText size="xs" weight="bold" color="muted" style={{ letterSpacing: 1.2, textTransform: "uppercase" }}>{t}</AppText>;

	return (
		<>
			<Screen title={v.no}>
				<Card collapsible title="Payment voucher">
					<KvList rows={[["Voucher no", v.no], ["Date", dfmt(v.date)], ["Category", e.cat], ["Expense", e.code]]} />
				</Card>

				<Card>
					<View style={{ gap: 2 }}>
						{label("From")}
						<AppText weight="bold">{branch?.name ?? "-"}</AppText>
						{branch?.address ? <AppText size="sm" color="muted">{branch.address}</AppText> : null}
						{branch?.gst ? <AppText size="sm" color="muted">GST {branch.gst}</AppText> : null}
						{branch?.phone ? <AppText size="sm" color="muted">Phone {branch.phone}</AppText> : null}
						{branch?.email ? <AppText size="sm" color="muted">{branch.email}</AppText> : null}
					</View>
					<View style={{ marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 }}>
						{label("Authorised by")}
						<AppText weight="bold">{v.by || "-"}</AppText>
						<AppText size="sm" color="muted">Mode {modeLabel(e.mode)}{e.bank ? " - " + e.bank : ""}</AppText>
					</View>
				</Card>

				<Card collapsible title="Item">
					<View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
						<View style={{ flex: 1 }}>
							<AppText weight="bold">{e.cat}</AppText>
							<AppText size="sm" color="muted">{e.notes || "-"}</AppText>
						</View>
						<AppText weight="bold">{money(e.amount)}</AppText>
					</View>
					<View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", justifyContent: "space-between" }}>
						<AppText weight="heavy">Total</AppText>
						<AppText weight="heavy">{money(e.amount)}</AppText>
					</View>
					<AppText size="sm" color="muted" style={{ marginTop: 8 }}>Amount in words: <AppText size="sm" weight="bold">{amountInWords(e.amount)}</AppText></AppText>
				</Card>

				<Card collapsible title="Payment details" actions={change ? <Button label="Edit" size="sm" variant="ghost" onPress={() => { setDetails(v.details); setEditing(true); }} /> : undefined}>
					<AppText>{v.details || "-"}</AppText>
				</Card>
				<Card title="Remarks"><AppText>{e.notes || "-"}</AppText></Card>
				<Card collapsible title="Supporting bill / receipt">
					<AppText>{v.receipt ?? "No receipt uploaded"}</AppText>
					{change ? <View style={{ marginTop: 10 }}><Button label={v.receipt ? "Replace receipt" : "Upload receipt"} variant="ghost" size="sm" onPress={pickReceipt} /><View style={{ height: 8 }} /><Button label="Take photo of receipt" variant="ghost" size="sm" onPress={() => void photoReceipt()} /></View> : null}
				</Card>

				<View style={{ marginTop: 16, gap: 12 }}>
					<Button label="Print" variant="ghost" block loading={busy === "print"} disabled={!!busy} onPress={() => void pdf("print")} />
					<Button label="Download PDF" variant="ghost" block loading={busy === "save"} disabled={!!busy} onPress={() => void pdf("save")} />
					{change ? <Button label="Delete voucher" variant="danger" block onPress={() => setDel(true)} /> : null}
				</View>
			</Screen>

			<Sheet visible={editing} title="Payment details" onClose={() => setEditing(false)} footer={<Button label="Save" block onPress={() => { void voucherDetailsOnServer(e.id, details.trim()).then((r) => { if (r !== undefined) setEditing(false); }); }} />}>
				<TextField label="Payment details" multiline value={details} onChange={setDetails} />
			</Sheet>
			<ReasonSheet
				visible={del}
				title="Delete voucher"
				text={`Delete voucher ${v.no}? This cannot be undone. The expense stays and a new voucher can be created for it. The deletion is recorded in the audit trail with your reason by ${cfg.user}.`}
				label="Delete"
				onClose={() => setDel(false)}
				onConfirm={(reason) => { const id = e.id; setDel(false); void voucherDeleteOnServer(id, reason).then((r) => { if (r !== undefined) router.back(); }); }}
			/>
		</>
	);
}
