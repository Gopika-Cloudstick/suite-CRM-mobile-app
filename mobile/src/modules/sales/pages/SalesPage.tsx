import { useState } from "react";
import { router } from "expo-router";
import { useInScope } from "@/common/hooks/useLookups";

import { Screen } from "@/common/components/layout/Screen";
import { AppText } from "@/common/components/ui/AppText";
import { Badge } from "@/common/components/ui/Badge";
import { Button } from "@/common/components/ui/Button";
import { Segmented, ToggleChip } from "@/common/components/ui/Chips";
import { Empty } from "@/common/components/ui/Empty";
import { TextField } from "@/common/components/ui/Fields";
import { ListItem } from "@/common/components/ui/Rows";
import { SearchBox } from "@/common/components/ui/SearchBox";
import { Sheet } from "@/common/components/ui/Sheet";
import { dfmt, money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useOnOpen } from "@/common/hooks/useOnOpen";
import { addProduct } from "../store/saleSlice";
import { saleTotal } from "../utils/saleMath";

export default function SalesPage() {
	const dispatch = useAppDispatch();
	const allSales = useAppSelector((s) => s.sales.sales);
	const inBranch = useInScope();
	const sales = allSales.filter((s) => inBranch(s.branch));
	const products = useAppSelector((s) => s.sales.products);
	const [tab, setTab] = useState("sales");
	const [q, setQ] = useState("");
	const [inStock, setInStock] = useState(false);
	const [form, setForm] = useState(false);
	const [f, setF] = useState({ name: "", cat: "", price: "", stock: "" });
	useOnOpen(form, () => { setF({ name: "", cat: "", price: "", stock: "" }); });

	const query = q.toLowerCase();
	const saleRows = sales.filter((s) => (s.id + s.cust).toLowerCase().includes(query));
	const productRows = products.filter((p) => (p.name + p.sku).toLowerCase().includes(query) && (!inStock || p.stock > 0));

	const saveProduct = () => {
		if (!f.name.trim() || !(+f.price > 0)) return toast("Name and price are required");
		dispatch(addProduct({ id: "p" + (products.length + 1), sku: "PRD-" + String(products.length + 1).padStart(3, "0"), name: f.name, cat: f.cat || "General", price: +f.price, stock: +f.stock || 0 }));
		setForm(false);
	};

	const header = (
		<>
			<Segmented value={tab} onChange={setTab} options={[["sales", "Sales"], ["products", "Products"]]} />
			<SearchBox value={q} onChangeText={setQ} placeholder={tab === "sales" ? "Sale no. or customer" : "Name or SKU"} />
			{tab === "products" ? <ToggleChip label="In stock only" on={inStock} onPress={() => setInStock((v) => !v)} /> : null}
		</>
	);

	return (
		<>
			{tab === "sales" ? (
				<Screen
					title="Sales"
					fab={{ label: "New sale", onPress: () => router.push("/sale/new") }}
					list={{
						data: saleRows,
						keyOf: (s) => s.id,
						render: (s) => (
							<ListItem title={s.cust && s.cust !== "-" ? `${s.id} · ${s.cust}` : s.id} subtitle={`${dfmt(s.date)} · ${s.staff} · ${s.mode}`} right={<><Badge status={s.status} /><AppText size="sm" weight="bold">{money(saleTotal(s))}</AppText></>} onPress={() => router.push({ pathname: "/sale/[id]", params: { id: s.id } })} />
						),
						empty: <Empty text="No sales found" />
					}}
				>
					{header}
				</Screen>
			) : (
				<Screen
					title="Sales"
					fab={{ label: "Add product", onPress: () => setForm(true) }}
					list={{
						data: productRows,
						keyOf: (p) => p.id,
						render: (p) => (
							<ListItem title={p.name} subtitle={`${p.sku} · ${p.cat}`} right={<><AppText weight="bold">{money(p.price)}</AppText><AppText size="sm" color={p.stock ? "muted" : "danger"}>{p.stock ? p.stock + " in stock" : "Out of stock"}</AppText></>} onPress={() => router.push({ pathname: "/product/[id]", params: { id: p.id } })} />
						),
						empty: <Empty text="No products found" />
					}}
				>
					{header}
				</Screen>
			)}
			<Sheet footer={
					<>
						<Button label="Save" block onPress={saveProduct} />
					</>
				} visible={form} title="Add product" onClose={() => setForm(false)}>
				<TextField label="Name" req value={f.name} onChange={(v) => setF({ ...f, name: v })} />
				<TextField label="Category" value={f.cat} onChange={(v) => setF({ ...f, cat: v })} />
				<TextField label="Price" req keyboard="decimal-pad" value={f.price} onChange={(v) => setF({ ...f, price: v })} />
				<TextField label="Opening stock" keyboard="number-pad" value={f.stock} onChange={(v) => setF({ ...f, stock: v })} />
			</Sheet>
		</>
	);
}
