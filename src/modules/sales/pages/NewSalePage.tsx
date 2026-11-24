import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Kv } from "@/common/components/ui/Kv";
import { PickRow, Row, Stack } from "@/common/components/ui/Rows";
import { PAY_MODES, TODAY } from "@/common/config/appConfig";
import { useSalesStaff } from "@/common/hooks/useLookups";
import { money, titleCase } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { saleCompleted } from "../store/saleSlice";
import type { CartLine } from "../types/sale.types";

export default function NewSalePage() {
	const dispatch = useAppDispatch();
	const staff = useSalesStaff();
	const products = useAppSelector((s) => s.sales.products);
	const count = useAppSelector((s) => s.sales.sales.length);
	const [who, setWho] = useState("");
	const [cart, setCart] = useState<CartLine[]>([]);
	const [phone, setPhone] = useState("");
	const [name, setName] = useState("");
	const [mode, setMode] = useState("cash");
	const [notes, setNotes] = useState("");
	const total = cart.reduce((t, c) => t + c.price * c.qty, 0);
	const stockOf = (id: string) => products.find((p) => p.id === id)?.stock ?? 0;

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
		dispatch(saleCompleted({ id: "SL-" + (513 + count - 3), date: TODAY, cust: name || "Walk-in", staff: who, items: cart.map((c) => [c.name, c.qty, c.price]), mode: titleCase(mode), status: "completed", notes, lines: cart.map((c) => ({ id: c.id, qty: c.qty })) }));
		router.back();
		toast("Sale completed");
	};

	return (
		<Screen title="New sale" bar={<Button label={`Complete sale · ${money(total)}`} flex={1} onPress={save} />}>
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
						<Kv label="Total" value={money(total)} total last />
					</>
				) : <AppText color="muted">Cart is empty.</AppText>}
			</Card>
			<Card title="Customer">
				<Stack>
					<TextField label="Phone number" keyboard="phone-pad" maxLength={10} value={phone} onChange={(v) => setPhone(v.replace(/\D/g, ""))} />
					<TextField label="Name" placeholder="Optional" autoCapitalize="words" value={name} onChange={setName} />
				</Stack>
			</Card>
			<Card title="Payment">
				<Stack>
					<SelectField label="Mode" value={mode} onChange={setMode} options={PAY_MODES} />
					<TextField label="Notes" multiline value={notes} onChange={setNotes} />
				</Stack>
			</Card>
		</Screen>
	);
}
