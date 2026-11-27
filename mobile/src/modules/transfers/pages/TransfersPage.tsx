import { useState } from "react";

import { Screen } from "@/common/components/layout/Screen";
import { Badge, Pill } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Segmented } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { DateField, SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { ListItem } from "@/common/components/ui/Rows";
import { Sheet } from "@/common/components/ui/Sheet";
import { TODAY } from "@/common/config/appConfig";
import { useBranch, useUser } from "@/common/hooks/useLookups";
import { dfmt, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addTransfer, setTransferStatus } from "../store/transferSlice";

const blank = { to: "", item: "", type: "permanent", date: TODAY, expected: "", note: "" };

export default function TransfersPage() {
	const dispatch = useAppDispatch();
	const user = useUser();
	const branch = useBranch();
	const transfers = useAppSelector((s) => s.transfers.transfers);
	const garments = useAppSelector((s) => s.inventory.garments);
	const products = useAppSelector((s) => s.sales.products);
	const branches = useAppSelector((s) => s.branches.branches);
	const [tab, setTab] = useState("garments");
	const [openId, setOpenId] = useState("");
	const [form, setForm] = useState(false);
	const [f, setF] = useState(blank);
	useOnOpen(form, () => { setF(blank); });

	const kind = tab === "garments" ? "garment" : "product";
	const rows = transfers.filter((t) => t.kind === kind);
	const open = transfers.find((t) => t.id === openId);
	const p = (k: keyof typeof blank) => (v: string) => setF((x) => ({ ...x, [k]: v }));
	const overdue = (t: (typeof transfers)[number]) => t.type === "temporary" && t.status === "active" && t.expected < TODAY;

	const create = () => {
		if (!f.to || !f.item) return toast("Select the destination and the item");
		if (f.type === "temporary" && !f.expected) return toast("Enter the expected return date");
		const [name, code] = f.item.split("|");
		dispatch(addTransfer({ id: "t" + Date.now(), kind, name, code, from: branch.name, to: branches.find((b) => b.id === f.to)!.name, type: f.type as "temporary" | "permanent", date: f.date, expected: f.expected, returned: "", note: f.note, by: user, status: f.type === "permanent" ? "completed" : "active" }));
		setForm(false);
		toast("Transfer created");
	};

	return (
		<>
			<Screen
				title="Stock transfers"
				fab={{ label: "New transfer", onPress: () => setForm(true) }}
				list={{
					data: rows,
					keyOf: (t) => t.id,
					render: (t) => (
						<ListItem
							title={t.name}
							subtitle={t.code}
							lines={[`${t.from} → ${t.to}`, `${titleCase(t.type)} · ${dfmt(t.date)}${t.expected ? " · Expected " + dfmt(t.expected) : ""}`, ...(t.note ? [t.note] : [])]}
							right={overdue(t) ? <Pill label="Overdue" color="statusOverdue" /> : <Badge status={t.status} />}
							onPress={() => setOpenId(t.id)}
						/>
					),
					empty: <Empty text="No transfers" />
				}}
			>
				<Segmented value={tab} onChange={setTab} options={[["garments", "Garments"], ["products", "Products"]]} />
			</Screen>

			<Sheet visible={!!open} title={open?.name ?? ""} onClose={() => setOpenId("")}>
				{open ? (
					<>
						<Kv label="From" value={open.from} />
						<Kv label="To" value={open.to} />
						<Kv label="Type" value={titleCase(open.type)} />
						<Kv label="Status" value={<Badge status={open.status} />} last />
						{open.type === "temporary" && open.status === "active" ? <Button label="Mark returned" block onPress={() => { dispatch(setTransferStatus({ id: open.id, status: "returned", returned: TODAY })); setOpenId(""); toast("Marked returned"); }} /> : null}
						{open.status === "active" ? <Button label="Cancel transfer" variant="danger" block onPress={() => { dispatch(setTransferStatus({ id: open.id, status: "cancelled" })); setOpenId(""); toast("Transfer cancelled"); }} /> : null}
					</>
				) : null}
			</Sheet>

			<Sheet visible={form} title={`New ${kind} transfer`} onClose={() => setForm(false)}>
				<TextField label="Source branch" value={branch.name} onChange={() => undefined} disabled />
				<SelectField label="Destination branch" req value={f.to} onChange={p("to")} options={branches.filter((b) => b.id !== branch.id).map((b) => [b.id, b.name])} placeholder="Select branch" />
				<SelectField label={`Select ${kind}`} req value={f.item} onChange={p("item")} placeholder={`Select ${kind}`} options={kind === "garment" ? garments.filter((g) => g.status === "available").map((g) => [g.name + "|" + g.bc, g.name + " · " + g.bc]) : products.map((x) => [x.name + "|" + x.sku, x.name])} />
				<SelectField label="Type" value={f.type} onChange={p("type")} options={[["permanent", "Permanent"], ["temporary", "Temporary"]]} />
				<DateField label="Transfer date" max={TODAY} value={f.date} onChange={p("date")} />
				{f.type === "temporary" ? <DateField label="Expected return date" min={f.date} value={f.expected} onChange={p("expected")} /> : null}
				<TextField label="Note" multiline value={f.note} onChange={p("note")} />
				<Button label="Create transfer" block onPress={create} />
			</Sheet>
		</>
	);
}

