import { View } from "react-native";

import { AppText } from "@/common/components/ui/AppText";
import { Button } from "@/common/components/ui/Button";
import { Row } from "@/common/components/ui/Rows";
import { useTheme } from "@/common/theme/ThemeProvider";
import { money } from "@/common/utils/format";
import { toast } from "@/common/utils/toast";
import type { Garment } from "@/modules/inventory/types/inventory.types";

interface Props {
	garment: Garment;
	/** The accessories taken, one entry for each piece (an accessory taken twice appears twice). */
	value: string[];
	onChange: (ids: string[]) => void;
	/** The most of an accessory that can be taken (what is in stock). Without it, there is no limit. */
	max?: (id: string) => number;
}

// Each accessory of the garment with how many are taken. The website prices every piece, so two of the same cost twice.
export function AccessoryStepper({ garment, value, onChange, max }: Props) {
	const { colors } = useTheme();
	const qty = (id: string) => value.filter((x) => x === id).length;
	const add = (id: string, name: string) => {
		const cap = max ? max(id) : Infinity;
		if (qty(id) >= cap) return toast(cap > 0 ? "Only " + cap + " " + name + " available in stock" : name + " is out of stock");
		onChange([...value, id]);
	};
	const less = (id: string) => { const at = value.lastIndexOf(id); if (at >= 0) onChange(value.filter((_, i) => i !== at)); };

	return (
		<View style={{ marginTop: 6 }}>
			{garment.acc.map((a, i) => {
				const n = qty(a.id);
				return (
					<Row key={a.id}>
						<View style={{ flex: 1, paddingVertical: 8, borderBottomWidth: i === garment.acc.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
							<AppText weight={n ? "bold" : "semibold"} numberOfLines={1}>{a.name}</AppText>
							<AppText size="sm" color="muted">{money(a.price)} each{n > 1 ? " · " + money(a.price * n) : ""}{max && Number.isFinite(max(a.id)) ? " · " + max(a.id) + " in stock" : ""}</AppText>
						</View>
						<Button label="−" variant="ghost" size="sm" disabled={!n} onPress={() => less(a.id)} accessibilityLabel={"Fewer " + a.name} />
						<AppText weight="bold" style={{ minWidth: 18 }} align="center">{n}</AppText>
						<Button label="+" variant="ghost" size="sm" disabled={n >= (max ? max(a.id) : Infinity)} onPress={() => add(a.id, a.name)} accessibilityLabel={"More " + a.name} />
					</Row>
				);
			})}
		</View>
	);
}
