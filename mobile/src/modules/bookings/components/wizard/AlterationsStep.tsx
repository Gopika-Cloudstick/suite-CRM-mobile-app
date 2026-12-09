import { View } from "react-native";

import { Button } from "@/common/components/ui/Button";
import { AppText } from "@/common/components/ui/AppText";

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
	errors?: Record<string, string>;
}

export function AlterationsStep({ draft, set, errors = {} }: Props) {
	const garments = useGarments();
	const tailors = useSalesStaff("Tailor", draft.branch);
	if (!draft.items.length) return <Empty text="Add garments first" />;
	// Tailor and expected completion are common to every alteration in the booking: they are asked once (below) and written
	// onto each alteration, so the saved data keeps its per-alteration shape. The shared values come from the first one
	// switched on; a newly switched-on alteration picks them up.
	const all = draft.items.flatMap((it) => [it.alt, ...(it.extra ?? []), ...Object.values(it.accAlt ?? {})]);
	const enabled = all.filter((a) => a.on);
	const shared = { tailor: enabled.find((a) => a.tailor)?.tailor ?? "", due: enabled.find((a) => a.due)?.due ?? "" };
	const patch = (i: number, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, alt: { ...it.alt, ...p } } : it)));
	const patchAcc = (i: number, aid: string, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, accAlt: { ...it.accAlt, [aid]: { ...(it.accAlt?.[aid] ?? blank), ...p } } } : it)));
	const patchExtra = (i: number, n: number, p: Partial<AlterationInput>) => set("items", draft.items.map((it, k) => (k === i ? { ...it, extra: (it.extra ?? []).map((a, m) => (m === n ? { ...a, ...p } : a)) } : it)));
	const addExtra = (i: number) => set("items", draft.items.map((it, k) => (k === i ? { ...it, extra: [...(it.extra ?? []), { ...blank, on: true, ...shared }] } : it)));
	const removeExtra = (i: number, n: number) => set("items", draft.items.map((it, k) => (k === i ? { ...it, extra: (it.extra ?? []).filter((_, m) => m !== n) } : it)));
	const toggle = (p: Partial<AlterationInput>) => (p.on ? { ...p, ...shared } : p);
	const setShared = (p: Partial<Pick<AlterationInput, "tailor" | "due">>) =>
		set("items", draft.items.map((it) => ({
			...it,
			alt: { ...it.alt, ...p },
			extra: it.extra?.map((a) => ({ ...a, ...p })),
			accAlt: it.accAlt ? Object.fromEntries(Object.entries(it.accAlt).map(([k, a]) => [k, { ...a, ...p }])) : it.accAlt
		})));
	const fields = (a: AlterationInput, key: string, on: (p: Partial<AlterationInput>) => void) => (
		<Stack>
			<TextField label="Location" req error={errors["loc:" + key]} placeholder="Waist, sleeve..." value={a.loc} onChange={(v) => on({ loc: v })} />
			<TextField label="Requirement" placeholder="Take in 2 inch" value={a.req} onChange={(v) => on({ req: v })} />
			<TextField label="Description" placeholder="Note for the tailor" value={a.desc} onChange={(v) => on({ desc: v })} />
		</Stack>
	);

	return (
		<>
			{draft.items.map((it, i) => {
				const g = garments.find((x) => x.id === it.gid)!;
				return (
					<Card key={it.gid} title={`${g.name} (${g.bc})`}>
						<SwitchRow label="Needs alteration" value={it.alt.on} onChange={(v) => set("items", draft.items.map((x, k) => (k === i ? { ...x, alt: { ...x.alt, ...toggle({ on: v }) }, ...(v ? {} : { extra: [] }) } : x)))} />
						{it.alt.on ? fields(it.alt, "alt:" + i, (p) => patch(i, p)) : null}
						{(it.extra ?? []).map((a, n) => (
							<View key={n} style={{ marginTop: 12, gap: 8 }}>
								<AppText size="sm" weight="bold" color="muted">Alteration {n + 2}</AppText>
								{fields(a, "extra:" + i + ":" + n, (p) => patchExtra(i, n, p))}
								<Button label={`Remove alteration ${n + 2}`} size="sm" variant="ghost" onPress={() => removeExtra(i, n)} />
							</View>
						))}
						{[...new Set(it.acc)].map((aid) => {
							const acc = g.acc.find((x) => x.id === aid);
							if (!acc) return null;
							const a = it.accAlt?.[aid] ?? blank;
							return (
								<View key={aid} style={{ marginTop: 8 }}>
									<SwitchRow label={`${acc.name} needs alteration`} value={a.on} onChange={(v) => patchAcc(i, aid, toggle({ on: v }))} />
									{a.on ? fields(a, "acc:" + i + ":" + aid, (p) => patchAcc(i, aid, p)) : null}
								</View>
							);
						})}
						{/* Directly under this garment's alterations, so every product has its own button. */}
						{it.alt.on ? <View style={{ marginTop: 12 }}><Button label="Add alteration" icon="plus" variant="ghost" block onPress={() => addExtra(i)} /></View> : null}
					</Card>
				);
			})}
			{enabled.length ? (
				<Card title={enabled.length > 1 ? `Tailor and date (all ${enabled.length} alterations)` : "Tailor and date"}>
					<Stack>
						<SelectField label="Tailor" req error={errors.tailor} placeholder="Select tailor" value={shared.tailor} options={tailors.map((s) => [s.name, s.name])} onChange={(v) => setShared({ tailor: v })} />
						<DateField label="Expected completion" req error={errors.due} min={TODAY} max={draft.pickup} value={shared.due} hint={`On or before the pickup date (${dfmt(draft.pickup)})`} onChange={(v) => setShared({ due: v })} />
					</Stack>
				</Card>
			) : null}
		</>
	);
}
