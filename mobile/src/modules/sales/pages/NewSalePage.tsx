import { saleCreateOnServer } from "@/common/api/writes";
import { useFormErrors } from "@/common/hooks/useFormErrors";
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { BankField } from "@/common/components/ui/BankField";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { Flex, PickRow, Row, Stack } from "@/common/components/ui/Rows";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useBranch, useCfg, useSalesStaff, useScope } from "@/common/hooks/useLookups";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { CameraScanner } from "@/modules/bookings/components/wizard/CameraScanner";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppSelector } from "@/store/hooks";
import { yearBlock } from "@/modules/branches/utils/financialYear";
import type { CartLine } from "../types/sale.types";
import { computeSale, productMatches, round2 } from "../utils/saleMath";

interface PayLine {
	amt: string;
	mode: string;
	bank: string;
	ref: string;
}

const newLine = (amt = ""): PayLine => ({ amt, mode: "cash", bank: "", ref: "" });

export default function NewSalePage() {
	const cfg = useCfg();
	const scope = useScope();
	const home = useBranch();
	const branches = useAppSelector((s) => s.branches.branches);
	const years = useAppSelector((s) => s.branches.years);
	const customers = useAppSelector((s) => s.customers.customers);
	// A super admin working across all branches chooses the branch the sale is made at; everyone else sells at their own.
	const [branchId, setBranchId] = useState(scope.all ? "" : home.id);
	const branch = branches.find((b) => b.id === branchId) ?? home;
	const staff = useSalesStaff(undefined, branchId);
	const all = useAppSelector((s) => s.sales.products);
	const products = all.filter((p) => p.branch === branchId);
	const [find, setFind] = useState("");
	const [scan, setScan] = useState(false);
	const [picked, setPicked] = useState(false);
	const [who, setWho] = useState("");
	const [cart, setCart] = useState<CartLine[]>([]);
	const [phone, setPhone] = useState("");
	const [name, setName] = useState("");
	const [discMode, setDiscMode] = useState<"percent" | "amount">("percent");
	const [disc, setDisc] = useState("");
	const [pays, setPays] = useState<PayLine[]>([newLine()]);
	const [notes, setNotes] = useState("");
	const stockOf = (id: string) => all.find((p) => p.id === id)?.stock ?? 0;
	const needle = find.trim().toLowerCase();
	const shown = products.filter((p) => p.active && p.stock > 0 && productMatches(p, find)).slice(0, 24);
	const matches = phone.length >= 1 && !picked ? customers.filter((c) => c.phone.startsWith(phone) && c.phone !== phone).slice(0, 5) : [];
	const chooseBranch = (id: string) => { setBranchId(id); setCart([]); setWho(""); };

	const t = computeSale(cart, discMode, Number(disc) || 0, cfg.tax);
	// With a single payment line the amount follows the total, so the common case needs no typing.
	const lineAmt = (p: PayLine) => (pays.length === 1 ? (t.total ? String(t.total) : "") : p.amt);
	const paid = round2(pays.reduce((s, p) => s + (Number(lineAmt(p)) || 0), 0));
	const patch = (i: number, v: Partial<PayLine>) => setPays(pays.map((x, k) => (k === i ? { ...x, ...v } : x)));

	const add = (id: string) => {
		const p = all.find((x) => x.id === id)!;
		if (!p.active) return toast(p.name + " is inactive");
		const line = cart.find((c) => c.id === id);
		if (line) {
			if (line.qty >= p.stock) return toast("Only " + p.stock + " in stock");
			setCart(cart.map((c) => (c.id === id ? { ...c, qty: c.qty + 1 } : c)));
		} else setCart([...cart, { id, name: p.name, price: p.price, qty: 1 }]);
	};

	// A scanned barcode is a SKU: the product goes into the cart if it is at this branch and in stock.
	const onScanned = (code: string) => {
		setScan(false);
		const p = all.find((x) => x.sku.toLowerCase() === code.trim().toLowerCase());
		if (!p) return toast("No product with the code " + code);
		if (p.branch !== branchId) return toast(p.name + " belongs to another branch than the one selected for this sale");
		if (p.stock < 1) return toast(p.name + " is out of stock");
		add(p.id);
	};

	const qty = (i: number, d: number) => {
		const c = cart[i];
		if (d > 0 && c.qty >= stockOf(c.id)) return toast("Only " + stockOf(c.id) + " in stock");
		const next = cart.map((x, k) => (k === i ? { ...x, qty: x.qty + d } : x)).filter((x) => x.qty > 0);
		setCart(next);
	};

	const { errors, check } = useFormErrors(() => {
		// Every problem is collected and shown together, so nothing is found one submit at a time.
		const e: Record<string, string> = {};
		if (!branchId) e.branch = "Select a branch";
		if (!cart.length) e.cart = "Add a product to the cart";
		if (staff.length && !who) e.who = "Select a sales person";
		if (!phone) e.phone = "Phone number is required";
		else if (!/^\d{10}$/.test(phone)) e.phone = "Enter a valid 10-digit phone number";
		if (discMode === "percent" && Number(disc) > 100) e.disc = "The discount cannot be more than 100%";
		if (discMode === "amount" && Number(disc) > t.sub) e.disc = "The discount cannot be more than the subtotal";
		if (pays.some((p) => Number(lineAmt(p)) < 0)) e.pay = "A payment amount cannot be negative";
		if (pays.some((p) => p.mode !== "cash" && !p.bank)) e.bank = "Select the bank for each non-cash payment";
		// The payment lines must add up to the sale exactly: nothing is left owing and nothing is over-collected.
		if (Math.abs(paid - t.total) > 0.005) e.pay = `Payments add up to ${money(paid)}, the sale is ${money(t.total)}`;
		return e;
	});
	const save = () => {
		const blocked = yearBlock(years);
		if (blocked) return toast(blocked);
		if (!check()) return;
		void saleCreateOnServer({
			branch: branch.id,
			staff: who,
			cust: name.trim(),
			phone,
			notes,
			discount: t.discount,
			date: TODAY,
			items: cart.map((c) => ({ pid: c.id, qty: c.qty })),
			payments: pays.filter((p) => Number(lineAmt(p)) > 0).map((p) => ({ mode: p.mode, amt: Number(lineAmt(p)), bank: p.bank, ref: p.ref }))
		}).then((id) => { if (id) router.back(); });
	};

	return (
		<Screen title="New sale" bar={<Button label={`Complete sale · ${money(t.total)}`} flex={1} onPress={save} />}>
			<Card collapsible title="Find product">
				<Stack>
					{scope.all ? <SelectField label="Branch" req error={errors.branch} value={branchId} onChange={chooseBranch} options={branches.map((b) => [b.id, b.name])} placeholder="Select branch" /> : null}
					<SelectField label="Sales person" req={staff.length > 0} error={errors.who} value={who} onChange={setWho} options={staff.map((s) => [s.name, s.name])} placeholder={branchId ? "Select sales person" : "Select a branch first"} disabled={!branchId} />
					{branchId ? (
						<>
							<View style={{ flexDirection: "row", gap: 8 }}>
								<SearchBox flat value={find} onChangeText={setFind} placeholder="Search by product ID, name or brand" />
								<Button icon="scan" variant="ghost" square accessibilityLabel="Scan a barcode" onPress={() => setScan(true)} />
							</View>
							{shown.map((p) => {
								const left = p.stock - (cart.find((c) => c.id === p.id)?.qty ?? 0);
								return <PickRow key={p.id} title={p.name} subtitle={[p.sku, p.size && "Size " + p.size, p.color].filter(Boolean).join(" · ")} right={<><AppText weight="bold">{money(p.price)}</AppText><AppText size="sm" color={left > 0 ? "muted" : "danger"}>{left > 0 ? left + " in stock" : "None left"}</AppText></>} onPress={() => add(p.id)} />;
							})}
							{shown.length === 0 ? <AppText color="muted">No products in stock match your search.</AppText> : null}
						</>
					) : <AppText color="muted">Select a branch to see its products.</AppText>}
				</Stack>
			</Card>
			<Card collapsible title={`Cart (${cart.length})`}>
				{cart.length ? (
					<>
						{cart.map((c, i) => (
							<Row key={c.id}>
								<View style={{ flex: 1, paddingVertical: 6 }}>
									<AppText weight="bold">{c.name}</AppText>
									<AppText size="sm" color="muted">{money(c.price)} each</AppText>
								</View>
								<Button label="−" variant="ghost" size="sm" onPress={() => qty(i, -1)} accessibilityLabel="Decrease" disabled={c.qty <= 1} />
								<AppText weight="bold">{c.qty}</AppText>
								<Button label="+" variant="ghost" size="sm" onPress={() => qty(i, 1)} accessibilityLabel="Increase" disabled={c.qty >= stockOf(c.id)} />
									<Button icon="x" variant="ghost" size="sm" onPress={() => setCart(cart.filter((_, k) => k !== i))} accessibilityLabel={"Remove " + c.name} />
							</Row>
						))}
						<Kv label="Subtotal" value={money(t.sub)} />
						{t.discount ? <Kv label="Discount" value={"−" + money(t.discount)} /> : null}
						<Kv label={`Tax (${cfg.tax}%)`} value={money(t.tax)} />
						<Kv label="Total" value={money(t.total)} total last />
					</>
				) : errors.cart ? <AppText size="xs" color="danger" accessibilityRole="alert">{errors.cart}</AppText> : <AppText color="muted">Cart is empty.</AppText>}
			</Card>
			<Card collapsible title="Discount">
				<Stack>
					<SelectField label="Discount type" value={discMode} onChange={(v) => { setDiscMode(v as "percent" | "amount"); setDisc(""); }} options={[["percent", "Percent (%)"], ["amount", "Amount (₹)"]]} />
					<TextField label={`Discount ${discMode === "percent" ? "(%)" : "(₹)"}`} error={errors.disc} keyboard="decimal-pad" placeholder="0" value={disc} onChange={(v) => setDisc(v.replace(/[^\d.]/g, ""))} hint="Taken off the subtotal before tax." />
				</Stack>
			</Card>
			<Card collapsible title="Customer">
				<Stack>
					<TextField label="Phone number" req error={errors.phone} keyboard="phone-pad" maxLength={10} placeholder="10-digit phone number" value={phone} onChange={(v) => { setPhone(v.replace(/\D/g, "")); setPicked(false); }} />
					{matches.map((c) => <PickRow key={c.id} title={c.phone} subtitle={c.name + (c.code ? " · " + c.code : "")} onPress={() => { setPhone(c.phone); setName(c.name); setPicked(true); }} />)}
					<TextField label="Name" placeholder="Optional" autoCapitalize="words" value={name} onChange={setName} />
				</Stack>
			</Card>
			<Card collapsible title="Payment">
				<Stack>
					{pays.map((p, i) => (
						<Stack key={i}>
							<Row top>
								<Flex><TextField label="Amount" error={i === 0 ? errors.pay : undefined} keyboard="decimal-pad" value={lineAmt(p)} onChange={(v) => patch(i, { amt: v.replace(/[^\d.]/g, "") })} disabled={pays.length === 1} /></Flex>
								<Flex><SelectField label="Mode" value={p.mode} onChange={(v) => patch(i, { mode: v })} options={PAY_MODES} /></Flex>
							</Row>
							{p.mode !== "cash" ? (
								<Row top>
									<Flex><BankField req error={p.mode !== "cash" && !p.bank ? errors.bank : undefined} value={p.bank} onChange={(v) => patch(i, { bank: v })} /></Flex>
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
			<CameraScanner visible={scan} onClose={() => setScan(false)} onScanned={onScanned} />
		</Screen>
	);
}
