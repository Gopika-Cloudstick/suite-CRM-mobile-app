import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { Flex, PickRow, Row, Stack } from "@/common/components/ui/Rows";
import { BANKS, PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBranch, useCfg, useSalesStaff } from "@/common/hooks/useLookups";
import { money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { saleCompleted } from "../store/saleSlice";
import type { CartLine, SalePayment } from "../types/sale.types";
import { computeSale, round2 } from "../utils/saleMath";

interface PayLine {
	amt: string;
	mode: string;
	bank: string;
	ref: string;
}

const newLine = (amt = ""): PayLine => ({ amt, mode: "cash", bank: "", ref: "" });
const modeLabel = (mode: string) => PAY_MODES.find(([k]) => k === mode)?.[1] ?? titleCase(mode);

export default function NewSalePage() {
	const dispatch = useAppDispatch();
	const cfg = useCfg();
	const branch = useBranch();
	const staff = useSalesStaff(undefined, branch.id);
	const products = useAppSelector((s) => s.sales.products);
	const sales = useAppSelector((s) => s.sales.sales);
	const [who, setWho] = useState("");
	const [cart, setCart] = useState<CartLine[]>([]);
	const [phone, setPhone] = useState("");
	const [name, setName] = useState("");
	const [discMode, setDiscMode] = useState<"percent" | "amount">("percent");
	const [disc, setDisc] = useState("");
	const [pays, setPays] = useState<PayLine[]>([newLine()]);
	const [notes, setNotes] = useState("");
	const stockOf = (id: string) => products.find((p) => p.id === id)?.stock ?? 0;

	const t = computeSale(cart, discMode, Number(disc) || 0, cfg.tax);
	// With a single payment line the amount follows the total, so the common case needs no typing.
	const lineAmt = (p: PayLine) => (pays.length === 1 ? (t.total ? String(t.total) : "") : p.amt);
	const paid = round2(pays.reduce((s, p) => s + (Number(lineAmt(p)) || 0), 0));
	const patch = (i: number, v: Partial<PayLine>) => setPays(pays.map((x, k) => (k === i ? { ...x, ...v } : x)));

	const add = (id: string) => {
		const p = products.find((x) => x.id === id)!;
		const line = cart.find((c) => c.id === id);
		if (line) {
			if (line.qty >= p.stock) return toast("Only " + p.stock + " in stock");
			setCart(cart.map((c) => (c.id === id ? { ...c, qty: c.qty + 1 } : c)));
		} else setCart([...cart, { id, name: p.name, price: p.price, qty: 1 }]);
	};

	const qty = (i: number, d: number) => {
		const c = cart[i];
		if (d > 0 && c.qty >= stockOf(c.id)) return toast("Only " + stockOf(c.id) + " in stock");
		const next = cart.map((x, k) => (k === i ? { ...x, qty: x.qty + d } : x)).filter((x) => x.qty > 0);
		setCart(next);
	};

	const save = () => {
		if (!cart.length) return toast("Add a product to the cart");
		if (!who) return toast("Select a sales person");
		if (phone && !/^\d{10}$/.test(phone)) return toast("Phone number must be 10 digits");
		if (discMode === "percent" && Number(disc) > 100) return toast("The discount cannot be more than 100%");
		if (discMode === "amount" && Number(disc) > t.sub) return toast("The discount cannot be more than the subtotal");
		if (pays.some((p) => Number(lineAmt(p)) < 0)) return toast("A payment amount cannot be negative");
		if (pays.some((p) => p.mode !== "cash" && !p.bank)) return toast("Select the bank for each non-cash payment");
		// The payment lines must add up to the sale exactly: nothing is left owing and nothing is over-collected.
		if (Math.abs(paid - t.total) > 0.005) return toast(`Payments add up to ${money(paid)}, the sale is ${money(t.total)}`);
		const payments: SalePayment[] = pays.filter((p) => Number(lineAmt(p)) > 0).map((p) => ({ mode: modeLabel(p.mode), amt: Number(lineAmt(p)), bank: p.bank || undefined, ref: p.ref || undefined }));
		const nextNo = sales.reduce((m, s) => Math.max(m, parseInt(s.id.replace(/\D/g, ""), 10) || 0), 0) + 1;
		dispatch(saleCompleted({
			id: "SL-" + nextNo,
			branch: branch.id,
			date: TODAY,
			cust: name.trim() || "Walk-in",
			staff: who,
			items: cart.map((c) => [c.name, c.qty, c.price]),
			mode: payments.length > 1 ? "Split" : payments[0]?.mode ?? "Cash",
			status: "completed",
			notes,
			discount: t.discount,
			taxPct: cfg.tax,
			tax: t.tax,
			total: t.total,
			payments,
			lines: cart.map((c) => ({ id: c.id, qty: c.qty }))
		}));
		router.back();
		toast("Sale completed");
	};

	return (
		<Screen title="New sale" bar={<Button label={`Complete sale · ${money(t.total)}`} flex={1} onPress={save} />}>
			<Card title="Find product">
				<Stack>
					<SelectField label="Sales person" value={who} onChange={setWho} options={staff.map((s) => [s.name, s.name])} placeholder="Select sales person" />
					{products.filter((p) => p.stock > 0).map((p) => <PickRow key={p.id} title={p.name} subtitle={`${p.sku} · ${p.stock} in stock`} right={<AppText weight="bold">{money(p.price)}</AppText>} onPress={() => add(p.id)} />)}
				</Stack>
			</Card>
			<Card title={`Cart (${cart.length})`}>
				{cart.length ? (
					<>
						{cart.map((c, i) => (
							<Row key={c.id}>
								<View style={{ flex: 1, paddingVertical: 6 }}>
									<AppText weight="bold">{c.name}</AppText>
									<AppText size="sm" color="muted">{money(c.price)} each</AppText>
								</View>
								<Button label="−" variant="ghost" size="sm" onPress={() => qty(i, -1)} accessibilityLabel="Decrease" />
								<AppText weight="bold">{c.qty}</AppText>
								<Button label="+" variant="ghost" size="sm" onPress={() => qty(i, 1)} accessibilityLabel="Increase" />
							</Row>
						))}
						<Kv label="Subtotal" value={money(t.sub)} />
						{t.discount ? <Kv label="Discount" value={"−" + money(t.discount)} /> : null}
						<Kv label={`Tax (${cfg.tax}%)`} value={money(t.tax)} />
						<Kv label="Total" value={money(t.total)} total last />
					</>
				) : <AppText color="muted">Cart is empty.</AppText>}
			</Card>
			<Card title="Discount">
				<Stack>
					<SelectField label="Discount type" value={discMode} onChange={(v) => { setDiscMode(v as "percent" | "amount"); setDisc(""); }} options={[["percent", "Percent (%)"], ["amount", "Amount (₹)"]]} />
					<TextField label={`Discount ${discMode === "percent" ? "(%)" : "(₹)"}`} keyboard="decimal-pad" placeholder="0" value={disc} onChange={(v) => setDisc(v.replace(/[^\d.]/g, ""))} hint="Taken off the subtotal before tax." />
				</Stack>
			</Card>
			<Card title="Customer">
				<Stack>
					<TextField label="Phone number" keyboard="phone-pad" maxLength={10} value={phone} onChange={(v) => setPhone(v.replace(/\D/g, ""))} />
					<TextField label="Name" placeholder="Optional" autoCapitalize="words" value={name} onChange={setName} />
				</Stack>
			</Card>
			<Card title="Payment">
				<Stack>
					{pays.map((p, i) => (
						<Stack key={i}>
							<Row>
								<Flex><TextField label="Amount" keyboard="decimal-pad" value={lineAmt(p)} onChange={(v) => patch(i, { amt: v.replace(/[^\d.]/g, "") })} disabled={pays.length === 1} /></Flex>
								<Flex><SelectField label="Mode" value={p.mode} onChange={(v) => patch(i, { mode: v })} options={PAY_MODES} /></Flex>
							</Row>
							{p.mode !== "cash" ? (
								<Row>
									<Flex><SelectField label="Bank" req value={p.bank} placeholder="Select bank" onChange={(v) => patch(i, { bank: v })} options={BANKS.map((b) => [b, b])} /></Flex>
									<Flex><TextField label="Reference" value={p.ref} onChange={(v) => patch(i, { ref: v })} /></Flex>
								</Row>
							) : null}
							{pays.length > 1 ? <Button label="Remove payment" variant="ghost" size="sm" onPress={() => setPays(pays.filter((_, k) => k !== i))} /> : null}
						</Stack>
					))}
					<Button label="Split payment" icon="plus" variant="ghost" size="sm" onPress={() => setPays([...pays.map((p) => ({ ...p, amt: p.amt || lineAmt(p) })), newLine()])} />
					{pays.length > 1 ? <Kv label="Collected" value={money(paid)} last /> : null}
					<TextField label="Notes" multiline value={notes} onChange={setNotes} />
				</Stack>
			</Card>
		</Screen>
	);
}
