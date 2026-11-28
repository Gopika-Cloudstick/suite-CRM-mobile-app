import { useState } from "react";

import { Button } from "@/common/components/ui/Button";
import { SwitchGroup, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Sheet } from "@/common/components/ui/Sheet";
import { useGarments } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch } from "@/store/hooks";
import { returnGarment } from "@/modules/bookings/store/bookingThunks";
import type { Booking } from "@/modules/bookings/types/booking.types";
import { useOnOpen } from "@/common/hooks/useOnOpen";

interface Props {
	booking: Booking;
	gid: string;
	date: string;
	visible: boolean;
	onClose: () => void;
}

export function InspectSheet({ booking: b, gid, date, visible, onClose }: Props) {
	const dispatch = useAppDispatch();
	const g = useGarments().find((x) => x.id === gid);
	const [miss, setMiss] = useState<Record<string, boolean>>({});
	const [dmg, setDmg] = useState(false);
	const [desc, setDesc] = useState("");
	const [repair, setRepair] = useState("");
	const [repl, setRepl] = useState("");
	useOnOpen(visible, () => { setMiss({}); setDmg(false); setDesc(""); setRepair(""); setRepl(""); });
	const it = b.items.find((i) => i.gid === gid);
	if (!g || !it) return null;
	const missing = Object.keys(miss).filter((k) => miss[k]);

	const confirm = () => {
		const bad = dmg || missing.length > 0;
		dispatch(returnGarment(b.id, gid, date, dmg, bad ? { gid, desc: dmg ? desc : "", missing: missing.map((a) => g.acc.find((x) => x.id === a)?.name ?? "").join(", "), repair: +repair || 0, replace: +repl || 0 } : null));
		onClose();
		toast(g.name + " returned");
	};

	return (
		<Sheet footer={
				<>
					<Button label="Confirm return" block onPress={confirm} />
				</>
			} visible={visible} title={"Inspect " + g.name} onClose={onClose}>
			<SwitchGroup>
			{it.acc.map((a) => {
				const ac = g.acc.find((x) => x.id === a);
				return ac ? <SwitchRow key={a} label={ac.name + " missing"} value={!!miss[a]} onChange={(v) => setMiss((p) => ({ ...p, [a]: v }))} /> : null;
			})}
			<SwitchRow label="Garment is damaged" value={dmg} onChange={setDmg} />
			</SwitchGroup>
			{dmg ? <><TextField label="Damage description" multiline value={desc} onChange={setDesc} /><TextField label="Repair cost" keyboard="decimal-pad" value={repair} onChange={setRepair} /></> : null}
			{missing.length ? <TextField label="Replacement cost" keyboard="decimal-pad" value={repl} onChange={setRepl} /> : null}
		</Sheet>
	);
}
