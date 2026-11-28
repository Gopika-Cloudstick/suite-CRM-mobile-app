import { useState } from "react";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Card } from "@/common/components/ui/Card";
import { SelectField, TextField } from "@/common/components/ui/Fields";
import { Stack } from "@/common/components/ui/Rows";
import { useCan } from "@/common/hooks/useLookups";
import { toast } from "@/common/utils/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { nextBarcodes } from "@/modules/inventory/utils/inventoryStats";
import { saveBarcode } from "../store/branchSlice";
import { BARCODE_DIGITS, type Branch } from "../types/branch.types";

// The barcodes of new stock: the prefix (the branch code when left empty), how many digits the number has, and a
// preview of the next barcode. Garments already stocked keep their barcodes.
export function BarcodeSettingsCard({ branch: b }: { branch: Branch }) {
	const dispatch = useAppDispatch();
	const can = useCan();
	const garments = useAppSelector((s) => s.inventory.garments);
	const custom = b.prefix !== b.code;
	const [prefix, setPrefix] = useState(custom ? b.prefix : "");
	const [digits, setDigits] = useState(String(b.barcodeDigits ?? 4));
	const [err, setErr] = useState("");
	const mayChange = can("Branch", "change");

	const effective = prefix.trim() || b.code;
	const next = nextBarcodes(garments, effective, 1, Number(digits))[0];
	const dirty = prefix.trim() !== (custom ? b.prefix : "") || Number(digits) !== (b.barcodeDigits ?? 4);

	const save = () => {
		const p = prefix.trim();
		if (p && !/^[A-Z0-9]{2,10}$/.test(p)) return setErr("Use 2 to 10 letters or digits");
		setErr("");
		dispatch(saveBarcode({ id: b.id, prefix: p, digits: Number(digits) }));
		toast("Barcode settings saved");
	};

	return (
		<Card title="Barcode settings">
			<Stack>
				<TextField label="Barcode prefix" value={prefix} onChange={(v) => { setPrefix(v.toUpperCase()); setErr(""); }} placeholder={b.code} maxLength={10} autoCapitalize="characters" disabled={!mayChange} error={err} hint={`2 to 10 letters or digits. Empty uses the branch code (${b.code}).`} />
				<SelectField label="Number length" value={digits} onChange={setDigits} disabled={!mayChange} options={BARCODE_DIGITS.map((n) => [String(n), n + " digits"] as [string, string])} />
				<AppText size="sm" color="muted">Next barcode for new stock</AppText>
				<AppText weight="bold" mono>{next}</AppText>
				<AppText size="sm" color="muted">Changing these settings only affects garments stocked in from now on. Existing barcodes and printed labels stay valid.</AppText>
				{mayChange ? (
					<>
						<Button label="Save barcode settings" block disabled={!dirty} onPress={save} />
						<Button label="Use branch code" variant="ghost" block disabled={prefix === ""} onPress={() => setPrefix("")} />
					</>
				) : null}
			</Stack>
		</Card>
	);
}
