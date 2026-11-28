import { Card } from "@/common/components/ui/Card";
import { Button } from "@/common/components/ui/Button";
import { PickRow, Stack } from "@/common/components/ui/Rows";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { AppText } from "@/common/components/ui/AppText";
import { ID_RULES } from "@/common/config/appConfig";
import { useCustomers } from "@/common/hooks/useLookups";
import type { BookingDraft, DraftCustomer } from "../../types/booking.types";
import { emptyCustomer } from "../../utils/draftMath";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
}

export function CustomerStep({ draft, set }: Props) {
	const customers = useCustomers();
	const c = draft.cust;
	const locked = !!c.id;
	const rule = c.idType ? ID_RULES[c.idType] : null;
	const patch = (p: Partial<DraftCustomer>) => set("cust", { ...c, ...p });
	const sug = /^\d{3,9}$/.test(c.phone) && !c.id ? customers.filter((x) => x.type === "rental" && x.phone.startsWith(c.phone)) : [];

	const onIdNo = (v: string) => {
		if (!rule) return patch({ idNo: v });
		patch({ idNo: (rule.digits ? v.replace(/\D/g, "") : v.toUpperCase()).slice(0, rule.len) });
	};

	return (
		<Card title="Customer">
			<Stack>
				<TextField label="Phone number" req keyboard="numeric" maxLength={10} placeholder="Search by phone" value={c.phone} disabled={locked} onChange={(v) => patch({ phone: v.replace(/\D/g, "").slice(0, 10) })} />
				{sug.map((x) => (
					<PickRow key={x.id} title={x.phone} subtitle={`${x.name} · ${x.code}`} onPress={() => set("cust", { id: x.id, phone: x.phone, name: x.name, email: x.email, address: x.address, city: x.city, idType: x.idType, idNo: x.idNo })} />
				))}
				{locked ? <Button label="Use a different customer" variant="ghost" size="sm" onPress={() => set("cust", emptyCustomer())} /> : null}
				<TextField label="Name" req value={c.name} disabled={locked} autoCapitalize="words" onChange={(v) => patch({ name: v })} />
				<TextField label="Email" keyboard="email-address" value={c.email} disabled={locked} onChange={(v) => patch({ email: v })} />
				<TextField label="Address" req value={c.address} disabled={locked} onChange={(v) => patch({ address: v })} />
				<TextField label="City" value={c.city} disabled={locked} onChange={(v) => patch({ city: v })} />
				<SelectField label="ID proof type (optional)" value={c.idType} disabled={locked} placeholder="Select ID proof type" options={Object.keys(ID_RULES).map((k) => [k, k === "Other" ? "Other (add your own)" : k])} onChange={(v) => patch({ idType: v, idNo: "" })} />
				<TextField label="ID proof number (optional)" value={c.idNo} disabled={locked || !c.idType} placeholder={rule?.ph} maxLength={rule?.len ?? 20} autoCapitalize="characters" hint={rule ? rule.hint : "Select the ID proof type first"} onChange={onIdNo} />
				{locked ? null : <AppText size="xs" color="muted">An ID proof photo can be attached from the customer profile after the booking is created.</AppText>}
			</Stack>
		</Card>
	);
}
