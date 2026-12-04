import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/common/components/ui/Button";
import { Sheet } from "@/common/components/ui/Sheet";
import { AppText } from "@/common/components/ui/AppText";

import { Card } from "@/common/components/ui/Card";
import { DateField, SelectField, SwitchRow, TextField } from "@/common/components/ui/Fields";
import { Empty } from "@/common/components/ui/Empty";
import { PickRow, Stack } from "@/common/components/ui/Rows";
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
	const [picking, setPicking] = useState(false);
	if (!draft.items.length) return <Empty text="Add garments first" />;
	// Tailor and expected completion are common to every alteration in the booking: they are asked once (below) and written
	// onto each alteration, so the saved data keeps its per-alteration shape. The shared values come from the first one
	// switched on; a newly switched-on alteration picks them up.
	const all = draft.items.flatMap((it) => [it.alt, ...Object.values(it.accAlt ?? {})]);
	const enabled = all.filter((a) => a.on);
	const shared = { tailor: enabled.find((a) => a.tailor)?.tailor ?? "", due: enabled.find((a) => a.due)?.due ?? "" };
	const patch = (i: number, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, alt: { ...it.alt, ...p } } : it)));
	const patchAcc = (i: number, aid: string, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, accAlt: { ...it.accAlt, [aid]: { ...(it.accAlt?.[aid] ?? blank), ...p } } } : it)));
	const toggle = (p: Partial<AlterationInput>) => (p.on ? { ...p, ...shared } : p);
	const setShared = (p: Partial<Pick<AlterationInput, "tailor" | "due">>) =>
		set("items", draft.items.map((it) => ({
			...it,
			alt: { ...it.alt, ...p },
			accAlt: it.accAlt ? Object.fromEntries(Object.entries(it.accAlt).map(([k, a]) => [k, { ...a, ...p }])) : it.accAlt
		})));
	const fields = (a: AlterationInput, on: (p: Partial<AlterationInput>) => void) => (
		<Stack>
			<TextField label="Location" req placeholder="Waist, sleeve..." value={a.loc} onChange={(v) => on({ loc: v })} />
			<TextField label="Requirement" placeholder="Take in 2 inch" value={a.req} onChange={(v) => on({ req: v })} />
			<TextField label="Description" placeholder="Note for the tailor" value={a.desc} onChange={(v) => on({ desc: v })} />
		</Stack>
	);

	// Everything that can still take an alteration: each garment, and each of its accessories, whose alteration is switched off.
	const targets = draft.items.flatMap((it, i) => {
		const g = garments.find((x) => x.id === it.gid);
		if (!g) return [];
		const out: { key: string; title: string; subtitle: string; on: () => void }[] = [];
		if (!it.alt.on) out.push({ key: it.gid, title: g.name, subtitle: g.bc, on: () => patch(i, toggle({ on: true })) });
		for (const aid of new Set(it.acc)) {
			const acc = g.acc.find((x) => x.id === aid);
			if (acc && !it.accAlt?.[aid]?.on) out.push({ key: it.gid + ":" + aid, title: acc.name, subtitle: "Accessory of " + g.name, on: () => patchAcc(i, aid, toggle({ on: true })) });
		}
		return out;
	});

	return (
		<>
			<Sheet visible={picking} title="Add new alteration" onClose={() => setPicking(false)}>
				<Stack gap={8}>
					{targets.length ? targets.map((t) => (
						<PickRow key={t.key} title={t.title} subtitle={t.subtitle} onPress={() => { t.on(); setPicking(false); }} />
					)) : <AppText size="sm" color="muted">Every garment and accessory in this booking already has an alteration.</AppText>}
				</Stack>
			</Sheet>
			{draft.items.map((it, i) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return (
					<Card key={it.gid} title={`${g.name} (${g.bc})`}>
						<SwitchRow label="Needs alteration" value={it.alt.on} onChange={(v) => patch(i, toggle({ on: v }))} />
						{it.alt.on ? fields(it.alt, (p) => patch(i, p)) : null}
						{[...new Set(it.acc)].map((aid) => {
							const acc = g.acc.find((x) => x.id === aid);
							if (!acc) return null;
							const a = it.accAlt?.[aid] ?? blank;
							return (
								<View key={aid} style={{ marginTop: 8 }}>
									<SwitchRow label={`${acc.name} needs alteration`} value={a.on} onChange={(v) => patchAcc(i, aid, toggle({ on: v }))} />
									{a.on ? fields(a, (p) => patchAcc(i, aid, p)) : null}
								</View>
							);
						})}
					</Card>
				);
			})}
			{/* Below the alterations listed above, so it stays within reach after the last one. */}
			<View style={{ marginTop: 4, marginBottom: 12 }}><Button label="Add new alteration" icon="plus" variant="ghost" block onPress={() => setPicking(true)} /></View>
			{enabled.length ? (
				<Card title={enabled.length > 1 ? `Tailor and date (all ${enabled.length} alterations)` : "Tailor and date"}>
					<Stack>
						<SelectField label="Tailor" req placeholder="Select tailor" value={shared.tailor} options={tailors.map((s) => [s.name, s.name])} onChange={(v) => setShared({ tailor: v })} />
						<DateField label="Expected completion" req min={TODAY} max={draft.pickup} value={shared.due} hint={`On or before the pickup date (${dfmt(draft.pickup)})`} onChange={(v) => setShared({ due: v })} />
					</Stack>
				</Card>
			) : null}
		</>
	);
}
