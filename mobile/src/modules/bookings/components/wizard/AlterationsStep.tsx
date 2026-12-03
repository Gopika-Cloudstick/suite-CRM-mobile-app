import { View } from "react-native";

import { Card } from "@/common/components/ui/Card";
import { DateField, SelectField, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Empty } from "@/common/components/ui/Empty";
import { Stack } from "@/common/components/ui/Rows";
import { useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { TODAY } from "@/common/config/appConfig";
import { dfmt } from "@/common/utils/format";
import type { AlterationInput, BookingDraft } from "../../types/booking.types";

const blank: AlterationInput = { on: false, loc: "", req: "", desc: "", tailor: "", due: "" };

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
}

export function AlterationsStep({ draft, set }: Props) {
	const garments = useGarments();
	const tailors = useSalesStaff("Tailor", draft.branch);
	if (!draft.items.length) return <Empty text="Add garments first" />;
	const patch = (i: number, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, alt: { ...it.alt, ...p } } : it)));
	const patchAcc = (i: number, aid: string, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, accAlt: { ...it.accAlt, [aid]: { ...(it.accAlt?.[aid] ?? blank), ...p } } } : it)));
	const fields = (a: AlterationInput, on: (p: Partial<AlterationInput>) => void) => (
		<Stack>
			<TextField label="Location" req placeholder="Waist, sleeve..." value={a.loc} onChange={(v) => on({ loc: v })} />
			<TextField label="Requirement" placeholder="Take in 2 inch" value={a.req} onChange={(v) => on({ req: v })} />
			<TextField label="Description" placeholder="Note for the tailor" value={a.desc} onChange={(v) => on({ desc: v })} />
			<SelectField label="Tailor" req placeholder="Select tailor" value={a.tailor} options={tailors.map((s) => [s.name, s.name])} onChange={(v) => on({ tailor: v })} />
			<DateField label="Expected completion" req min={TODAY} max={draft.pickup} value={a.due} hint={`On or before the pickup date (${dfmt(draft.pickup)})`} onChange={(v) => on({ due: v })} />
		</Stack>
	);

	return (
		<>
			{draft.items.map((it, i) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return (
					<Card key={it.gid} title={`${g.name} (${g.bc})`}>
						<SwitchRow label="Needs alteration" value={it.alt.on} onChange={(v) => patch(i, { on: v })} />
						{it.alt.on ? fields(it.alt, (p) => patch(i, p)) : null}
						{[...new Set(it.acc)].map((aid) => {
							const acc = g.acc.find((x) => x.id === aid);
							if (!acc) return null;
							const a = it.accAlt?.[aid] ?? blank;
							return (
								<View key={aid} style={{ marginTop: 8 }}>
									<SwitchRow label={`${acc.name} needs alteration`} value={a.on} onChange={(v) => patchAcc(i, aid, { on: v })} />
									{a.on ? fields(a, (p) => patchAcc(i, aid, p)) : null}
								</View>
							);
						})}
					</Card>
				);
			})}
		</>
	);
}
