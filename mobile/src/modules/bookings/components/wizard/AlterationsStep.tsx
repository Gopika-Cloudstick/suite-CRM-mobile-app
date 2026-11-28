import { Card } from "@/common/components/ui/Card";
import { DateField, SelectField, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Empty } from "@/common/components/ui/Empty";
import { Stack } from "@/common/components/ui/Rows";
import { useGarments, useSalesStaff } from "@/common/hooks/useLookups";
import { dfmt } from "@/common/utils/format";
import type { AlterationInput, BookingDraft } from "../../types/booking.types";

interface Props {
	draft: BookingDraft;
	set: <K extends keyof BookingDraft>(k: K, v: BookingDraft[K]) => void;
}

export function AlterationsStep({ draft, set }: Props) {
	const garments = useGarments();
	const tailors = useSalesStaff("Tailor", draft.branch);
	if (!draft.items.length) return <Empty text="Add garments first" />;
	const patch = (i: number, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, alt: { ...it.alt, ...p } } : it)));

	return (
		<>
			{draft.items.map((it, i) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return (
					<Card key={it.gid} title={`${g.name} (${g.bc})`}>
						<SwitchRow label="Needs alteration" value={it.alt.on} onChange={(v) => patch(i, { on: v })} />
						{it.alt.on ? (
							<Stack>
								<TextField label="Location" req placeholder="Waist, sleeve..." value={it.alt.loc} onChange={(v) => patch(i, { loc: v })} />
								<TextField label="Requirement" placeholder="Take in 2 inch" value={it.alt.req} onChange={(v) => patch(i, { req: v })} />
								<TextField label="Description" placeholder="Note for the tailor" value={it.alt.desc} onChange={(v) => patch(i, { desc: v })} />
								<SelectField label="Tailor" req placeholder="Select tailor" value={it.alt.tailor} options={tailors.map((s) => [s.name, s.name])} onChange={(v) => patch(i, { tailor: v })} />
								<DateField label="Expected completion" req max={draft.pickup} value={it.alt.due} hint={`On or before the pickup date (${dfmt(draft.pickup)})`} onChange={(v) => patch(i, { due: v })} />
							</Stack>
						) : null}
					</Card>
				);
			})}
		</>
	);
}
