import { cleanPin } from "@/common/utils/pincode";
import { useState } from "react";

import { customerSaveOnServer } from "@/common/api/writes";
import { Card } from "@/common/components/ui/Card";
import { Button } from "@/common/components/ui/Button";
import { PickRow, Stack } from "@/common/components/ui/Rows";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { AppText } from "@/common/components/ui/AppText";
import { ID_RULES } from "@/common/config/appConfig";
import { useCfg, useCustomers } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { updateCustomer } from "@/modules/customers/store/customerSlice";
import type { BookingDraft, DraftCustomer } from "../../types/booking.types";
import { customerErrors, emptyCustomer } from "../../utils/draftMath";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
	/** Set once Next was pressed with the customer incomplete: every missing or wrong field is then marked, and clears as it is fixed. */
	showErrors?: boolean;
}

export function CustomerStep({ draft, set, showErrors }: Props) {
	const customers = useCustomers();
	const cfg = useCfg();
	const [editTried, setEditTried] = useState(false);
	const c = draft.cust;
	const dispatch = useAppDispatch();
	// The saved customer being edited right here (as the website's "Edit customer"); cleared when another customer is picked.
	const [editingId, setEditingId] = useState("");
	const editing = !!c.id && editingId === c.id;
	const saved = customers.find((x) => x.id === c.id);
	const locked = !!c.id && !editing;
	const rule = c.idType ? ID_RULES[c.idType] : null;
	const patch = (p: Partial<DraftCustomer>) => set("cust", { ...c, ...p });
	const errors = showErrors || editTried ? customerErrors(c, cfg) : {};
	const sug = /^\d{3,9}$/.test(c.phone) && !c.id ? customers.filter((x) => x.phone.startsWith(c.phone)) : [];

	const onIdNo = (v: string) => {
		if (!rule) return patch({ idNo: v });
		patch({ idNo: (rule.digits ? v.replace(/\D/g, "") : v.toUpperCase()).slice(0, rule.len) });
	};

	const saveEdit = () => {
		if (!saved) return;
		const bad = Object.keys(customerErrors(c, cfg)).length;
		if (bad) { setEditTried(true); return toast(bad === 1 ? "Please fix the highlighted field" : "Please fill the " + bad + " highlighted fields"); }
		const twin = customers.find((x) => x.phone === c.phone && x.id !== saved.id && x.type === saved.type);
		if (twin) return toast(`${c.phone} is already registered to ${twin.name} (${twin.code})`);
		const next = { ...saved, name: c.name.trim(), phone: c.phone, email: c.email.trim(), address: c.address.trim(), city: c.city.trim(), pincode: c.pincode.trim(), idType: c.idType, idNo: c.idNo.trim() };
		dispatch(updateCustomer(next));
		customerSaveOnServer(next, false);
		setEditingId("");
	};
	const cancelEdit = () => {
		if (saved) set("cust", { id: saved.id, phone: saved.phone, name: saved.name, email: saved.email, address: saved.address, city: saved.city, pincode: saved.pincode ?? "", idType: saved.idType, idNo: saved.idNo });
		setEditingId("");
	};

	return (
		<Card collapsible title="Customer">
			<Stack>
				<TextField label="Phone number" req error={errors.phone} keyboard="numeric" maxLength={10} placeholder="Search by phone" value={c.phone} disabled={!!c.id && !editing} onChange={(v) => patch({ phone: v.replace(/\D/g, "").slice(0, 10) })} />
				{sug.map((x) => (
					<PickRow key={x.id} title={x.phone} subtitle={`${x.name} · ${x.code}`} onPress={() => set("cust", { id: x.id, phone: x.phone, name: x.name, email: x.email, address: x.address, city: x.city, pincode: x.pincode ?? "", idType: x.idType, idNo: x.idNo })} />
				))}
				{c.id ? (
					editing ? (
						<>
							<Button label="Save customer changes" size="sm" onPress={saveEdit} />
							<Button label="Cancel" variant="ghost" size="sm" onPress={cancelEdit} />
						</>
					) : (
						<>
							<Button label="Edit customer" icon="edit" variant="ghost" size="sm" onPress={() => setEditingId(c.id!)} />
							<Button label="Use a different customer" variant="ghost" size="sm" onPress={() => set("cust", emptyCustomer())} />
						</>
					)
				) : null}
				<TextField label="Name" req error={errors.name} value={c.name} disabled={locked} autoCapitalize="words" onChange={(v) => patch({ name: v })} />
				<TextField label="Email" error={errors.email} keyboard="email-address" value={c.email} disabled={locked} onChange={(v) => patch({ email: v })} />
				<TextField label="Address" req error={errors.address} value={c.address} disabled={locked} onChange={(v) => patch({ address: v })} />
				<TextField label="City" value={c.city} disabled={locked} onChange={(v) => patch({ city: v })} />
				<TextField label="PIN code" req error={errors.pincode} keyboard="number-pad" maxLength={6} placeholder="6-digit PIN code" value={c.pincode} disabled={locked} onChange={(v) => patch({ pincode: cleanPin(v) })} />
				<SelectField label={cfg.requireId ? "ID proof type" : "ID proof type (optional)"} req={cfg.requireId} error={errors.idType} value={c.idType} disabled={locked} placeholder="Select ID proof type" options={Object.keys(ID_RULES).map((k) => [k, k === "Other" ? "Other (add your own)" : k])} onChange={(v) => patch({ idType: v, idNo: "" })} />
				<TextField label="ID proof number (optional)" error={errors.idNo} value={c.idNo} disabled={locked || !c.idType} placeholder={rule?.ph} maxLength={rule?.len ?? 20} autoCapitalize="characters" hint={rule ? rule.hint : "Select the ID proof type first"} onChange={onIdNo} />
				{locked ? null : <AppText size="xs" color="muted">An ID proof photo can be attached from the customer profile after the booking is created.</AppText>}
			</Stack>
		</Card>
	);
}
